#!/usr/bin/env python3
"""
Validate changelog entries against the humanizer gate and render the
Follow-section foldouts.

Source of truth (hand-written, committed):
    site/changelog/*.md        one file per release entry, named YYYY-MM-slug.md
                               Each file starts with an H2 date heading, e.g.
                               "## December 2026". No H1.

What this script does:
  1. runs every entry through the ArticlesGen humanlike gate
     (articlegen.humanlike.check) and prints the report per file.
     The gate lives in a local project that does not exist on CI runners;
     when the import fails the check degrades to a warning and the
     entries are accepted unchecked (set SS_ARTICLESGEN_SRC to point
     the gate elsewhere).
  2. exits non-zero if any entry has strong tells or a weak cluster,
     so the build can gate on it
  3. if ALL entries pass, renders at most MAX_ENTRIES of them (newest
     first) into the theme partial
     site/overrides/partials/changelog-foldouts.html, which main.html
     includes under the Follow UI (landing rail + phone disclosure).
     The rendered partial is a derived artifact (gitignored).

Run:
    python3 tools/check_changelog.py
"""
from __future__ import annotations

import html
import os
import re
import sys
from pathlib import Path

# Override with SS_ARTICLESGEN_SRC for testing the degraded path.
ARTICLESGEN_SRC = os.environ.get(
    "SS_ARTICLESGEN_SRC", "/Users/degged/Projects/ML/Apps/ArticlesGen/src")
SITE = Path(__file__).resolve().parents[1]
CHANGELOG_DIR = SITE / "changelog"
PARTIAL = SITE / "overrides" / "partials" / "changelog-foldouts.html"
MAX_ENTRIES = 3


def entry_files() -> list[Path]:
    files = [p for p in CHANGELOG_DIR.glob("*.md")]
    # YYYY-MM-slug.md names sort newest-first in reverse lexicographic order.
    return sorted(files, key=lambda p: p.name, reverse=True)[:MAX_ENTRIES]


_gate_state: str | None = None  # None = not tried, True/False = import result


def _gate_available() -> bool:
    """True when the ArticlesGen humanlike gate can be imported.

    The gate lives in a local project (ArticlesGen) that does not exist on
    CI runners, so a missing import degrades to a warning instead of
    failing the build. Local runs still enforce the gate strictly."""
    global _gate_state
    if _gate_state is None:
        try:
            sys.path.insert(0, ARTICLESGEN_SRC)
            import articlegen.humanlike  # noqa: F401
            _gate_state = True
        except Exception:
            _gate_state = False
    return _gate_state


def check_prose(text: str) -> dict | None:
    """Returns the gate report, or None when the gate is unavailable."""
    if not _gate_available():
        return None
    from articlegen import humanlike
    return humanlike.check(text)


def summarize(name: str, report: dict | None) -> bool:
    if report is None:
        print(f"\n== {name} ==")
        print("gate unavailable (ArticlesGen not found); entry accepted without check")
        return True
    strong = report.get("strong") or []
    weak = report.get("weak") or []
    issues = report.get("issues") or []
    passed = report.get("passed", False)
    print(f"\n== {name} ==")
    print(f"passed: {passed}  strong: {len(strong)}  weak: {len(weak)}  issues: {len(issues)}")
    for s in strong:
        print(f"  STRONG: {s}")
    for w in weak:
        print(f"  weak:   {w}")
    if not passed:
        for i in issues[:20]:
            print(f"  issue:  {i}")
    return bool(passed)


H2_RE = re.compile(r"^##\s+(.*)$", re.M)
H3_RE = re.compile(r"^###\s+(.*)$", re.M)


def render_body(md: str) -> str:
    """Minimal render of the entry markdown subset: H3 group labels,
    '- ' bullet lists, and plain paragraphs."""
    out: list[str] = []
    list_buf: list[str] = []

    def flush_list() -> None:
        if list_buf:
            out.append("<ul>" + "".join(list_buf) + "</ul>")
            list_buf.clear()

    for raw in md.splitlines():
        line = raw.strip()
        if not line:
            flush_list()
            continue
        m3 = H3_RE.match(line)
        if m3:
            flush_list()
            out.append(f'<h4 class="ss-changelog__group">{html.escape(m3.group(1))}</h4>')
            continue
        m2 = H2_RE.match(line)
        if m2:
            # The date heading becomes the foldout summary, not body content.
            continue
        if line.startswith("- "):
            list_buf.append(f"<li>{html.escape(line[2:])}</li>")
            continue
        flush_list()
        out.append(f"<p>{html.escape(line)}</p>")
    flush_list()
    return "\n".join(out)


def render_partial(entries: list[Path]) -> str:
    parts: list[str] = []
    for i, f in enumerate(entries):
        md = f.read_text(encoding="utf-8").strip()
        m2 = H2_RE.search(md)
        label = html.escape(m2.group(1)) if m2 else html.escape(f.stem)
        # The newest entry starts unfolded and carries an accent dot;
        # older ones stay collapsed and quiet.
        newest = i == 0
        parts.append(
            f'<details class="ss-changelog__entry{" ss-changelog__entry--new" if newest else ""}"{" open" if newest else ""}>\n'
            f'  <summary><span>{label}</span></summary>\n'
            f'  <div class="ss-changelog__body">\n{render_body(md)}\n  </div>\n'
            '</details>'
        )
    return "\n".join(parts) + "\n"


def main() -> int:
    if not CHANGELOG_DIR.exists():
        sys.exit(f"error: {CHANGELOG_DIR} not found")
    files = entry_files()
    if not files:
        sys.exit(f"error: no entry files in {CHANGELOG_DIR}")

    all_ok = True
    gated = 0
    for f in files:
        report = check_prose(f.read_text(encoding="utf-8"))
        if report is not None:
            gated += 1
        all_ok = all_ok and summarize(f.name, report)

    if not all_ok:
        print("\nFAILED: fix the entries above, then re-run.")
        return 1

    PARTIAL.parent.mkdir(parents=True, exist_ok=True)
    PARTIAL.write_text(render_partial(files), encoding="utf-8")
    if gated:
        print(f"\nAll {len(files)} entries passed the gate. "
              f"Rendered foldouts -> {PARTIAL}")
    else:
        print(f"\n{len(files)} entries rendered without gate checks "
              f"(ArticlesGen unavailable). Rendered foldouts -> {PARTIAL}")
    return 0


if __name__ == "__main__":
    sys.exit(main())