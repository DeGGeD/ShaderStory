#!/usr/bin/env python3
"""
Build the Shader Story documentation site staging area.

Canonical source of truth (never modified by this script):
    Chapters/**/*.md              the articles
    Resources/Images/**/(gif|png) the demo / shader-graph images

What this derived tool does:
  1. walks `Chapters/` and rewrites every article for the web:
       - injects YAML frontmatter (title + description)
       - removes the redundant `# Shader Story` H1 and the title H2
       - rewrites `github.com/.../blob/...` URLs to *relative* site paths
         (images + internal chapter links)
       - normalises malformed nested links `[A]([B](C))` -> `[A](C)`
       - expands the hidden demo mount (HTML comment) back into a container +
         script tags, and strips the GitHub-only demo note (a self-link on the
         site would be meaningless)
  2. copies only the images that are actually referenced, so every Unity
     project asset (`.meta`, `.mat`, `.unity`, `.fbx`, `Workshops/`, ...)
     stays OUT of the site, and stages the shared interactive-demo assets
     (`site/assets/` -> `docs/assets/`) for pages that opt in via the
     `__DEMO_ASSETS__` token.
  3. generates a categorised navigation tree + a landing page (`index.md`).
  4. emits `site/mkdocs.yml` from the checked-in template + the nav.

Relative links (rather than absolute) mean the built site works identically
whether it is served from the domain root, a `/ShaderStory` sub-path on GitHub
Pages, or opened straight from disk via `file://`.

  - Markdown links to other chapters are written as relative `.md` paths;
    MkDocs rewrites their depth to match `use_directory_urls`.
  - Raw-HTML `<img src>` is *not* rewritten by MkDocs, so image paths are
    computed against the page's output directory directly.
  - References to files that don't exist in the repo are left as external
    GitHub links, so stale links degrade gracefully instead of 404-ing.

Generated output (gitignored, regenerated on every run):
    site/docs/**      the staging tree MkDocs builds from
    site/mkdocs.yml   generated config (template + nav)

Run:
    python tools/build_site.py
"""
from __future__ import annotations

import os
import re
import shutil
import sys
from pathlib import Path

# --------------------------------------------------------------------------- #
# Paths
# --------------------------------------------------------------------------- #
REPO       = Path(__file__).resolve().parents[2]      # .../ShaderStory
SITE       = REPO / "site"
DOCS       = SITE / "docs"
TEMPLATE   = SITE / "mkdocs.template.yml"
GENERATED  = SITE / "mkdocs.yml"
CHAPTERS   = REPO / "Chapters"
IMAGES     = REPO / "Resources" / "Images"
ASSETS     = SITE / "assets"
GITHUB_IMG = IMAGES / "Github"

BLOB_RE  = re.compile(r"https://github\.com/DeGGeD/ShaderStory/blob/main/([^)\s\"'<>]+)")
IMG_EXT  = (".gif", ".png", ".jpg", ".jpeg", ".webp", ".svg")

# Category order + labels. Drives the navigation and the landing page.
CATEGORIES = [
    ("Foundations", "Foundations",
     "The engine-agnostic core: what lives on a mesh, how a frame is rendered, "
     "and the surfaces and shadows that make it read. Start here."),
    ("Textures", "Textures",
     "Where color and detail live: how to read a texture, project UVs from anywhere, "
     "and set them moving with time."),
    ("CommonFunctions", "Common Functions",
     "Core HLSL math and vector functions, each with a live visual demo."),
    ("Derivatives", "Derivatives",
     "Screen-space derivatives for stylised edges, silhouettes and hard-surface shading."),
    ("Patterns", "Patterns & Shapes",
     "Procedural 2D shapes, patterns and noise functions."),
    ("Lighting", "Lighting Models",
     "From classic shading to stylised models, matcaps and image-based lighting."),
    ("VertexAnimation", "Vertex Animation",
     "GPU-driven motion: coordinate spaces, time, masks, patterns and shipping notes."),
]

# Optional per-category reading order (by file basename). When set, the nav and
# the landing page list that category's direct files in this order instead of
# alphabetical; files not listed keep alphabetical order and sort after.
CATEGORY_ORDER = {
    "Textures": [
        "Introduction.md",
    ],
    "Foundations": [
        "MeshData.md",
        "Interpolation.md",
        "RenderPipeline.md",
        "ForwardDeferred.md",
        "NormalMaps.md",
        "ShadowMapping.md",
    ],
}

# Repo-relative image paths collected while rewriting URLs (deduped on copy).
referenced_images: set[str] = set()


# --------------------------------------------------------------------------- #
# Small helpers
# --------------------------------------------------------------------------- #
def yq(s: str) -> str:
    """Double-quote a string for safe use in YAML.

    Escapes backslashes first, then double-quotes, so the result is always a
    valid double-quoted YAML scalar regardless of the input content."""
    s = s.replace("\\", "\\\\")
    s = s.replace('"', '\\"')
    return '"' + s + '"'


def pretty(name: str) -> str:
    """Prettify a CamelCase directory name: 'PivotMotion' -> 'Pivot Motion'."""
    return re.sub(r"(?<!^)(?=[A-Z])", " ", name)


def disambiguate(names: list[str], parents: list[Path]) -> list[str]:
    """Prefix duplicated labels with their parent folder's pretty name.

    Nested sections can hold files that share a title (e.g. 2D.md / 3D.md
    under several noise folders); on the flat generated lists the parent
    folder keeps them distinguishable."""
    counts: dict[str, int] = {}
    for n in names:
        counts[n] = counts.get(n, 0) + 1
    return [f"{pretty(p.name)} {n}" if counts[n] > 1 else n
            for n, p in zip(names, parents)]


def _first_h2(raw: str) -> str | None:
    m = re.search(r"^##\s+(.+?)\s*$", raw, re.M)
    return m.group(1).strip() if m else None


def full_title(raw: str, fallback: str) -> str:
    return _first_h2(raw) or fallback


def short_title(raw: str, fallback: str) -> str:
    h2 = _first_h2(raw)
    if h2:
        tail = h2.split(":")[-1].strip()
        if tail:
            return tail
    return fallback


def description(raw: str) -> str:
    m = re.search(r"^>\s?(.+?)\s*$", raw, re.M)
    if not m:
        return ""
    return re.sub(r"[*_`]", "", m.group(1))[:240]


def rel_docs(path: Path) -> str:
    """Docs-relative path (drops the `Chapters/` prefix)."""
    return path.relative_to(CHAPTERS).as_posix()


def rel_link(from_dir: str, to_path: str) -> str:
    """A path from a docs directory to a docs file, expressed relative.

    `from_dir` is the reference base (``"."`` for the site root)."""
    from_dir = (from_dir or ".").replace(os.sep, "/")
    to_dir = os.path.dirname(to_path).replace(os.sep, "/") or "."
    base = os.path.relpath(to_dir, from_dir).replace(os.sep, "/")
    name = os.path.basename(to_path)
    return name if base == "." else f"{base}/{name}"


def page_output_base(docs_path: str) -> str:
    """The docs directory a page's HTML is served from.

    With `use_directory_urls: true`, a page `a/b.md` is served from `a/b/` (one
    extra directory level versus its source). Raw-HTML `<img src>` is *not*
    rewritten by MkDocs, so image paths are computed against this output
    directory. Markdown links *are* rewritten, so those use the source dir."""
    d = os.path.dirname(docs_path).replace(os.sep, "/") or "."
    name = os.path.basename(docs_path)
    if name == "index.md":
        return "."                       # the landing page is served at the root
    return f"{d}/{name}" if d != "." else name


# --------------------------------------------------------------------------- #
# URL rewriting
# --------------------------------------------------------------------------- #
def rewrite_urls(text: str, page_docs_path: str) -> str:
    from_src = os.path.dirname(page_docs_path) or "."   # for .md links (MkDocs rewrites)
    from_out = page_output_base(page_docs_path)        # for <img> (MkDocs leaves as-is)

    def repl(m: re.Match) -> str:
        path = m.group(1)
        low = path.lower()
        # internal link to another chapter -> relative .md link (MkDocs rewrites depth)
        if low.endswith(".md") and path.startswith("Chapters/"):
            if (REPO / path).exists():
                return rel_link(from_src, path[len("Chapters/"):])
            return m.group(0)        # stale link in source -> keep external GitHub URL
        # image asset -> relative path to the staged copy (computed for output depth)
        if low.endswith(IMG_EXT) or path.startswith("Resources/Images/"):
            if (REPO / path).exists():
                referenced_images.add(path)
                return rel_link(from_out, path)
            return m.group(0)        # missing image -> keep external GitHub URL
        # anything else (e.g. a .shader/.mat file): keep the GitHub link
        return m.group(0)

    text = BLOB_RE.sub(repl, text)
    # Normalise malformed nested links:  [A]([B](C))  ->  [A](C)
    text = re.sub(r"\[([^\]]+)\]\(\[[^\]]*\]\(([^)]+)\)\)", r"[\1](\2)", text)
    return text



# --------------------------------------------------------------------------- #
# Demo source comments (GitHub-only note + hidden mount config)
# --------------------------------------------------------------------------- #
# The source markdown keeps the demo mount (container + script tags) inside an
# HTML comment, so the GitHub render shows the note and the link to the site
# page, never raw <script> text. On the site the comment is expanded back into
# the mount and the note is removed: the live demo is right there, so a
# "this runs on the site" link would be a self-link.
SS_NOTE_RE = re.compile(
    r"<!--\s*ss-note\s*-->.*?<!--\s*/ss-note\s*-->\n{0,2}",
    re.S,
)
SS_DEMO_RE = re.compile(
    r"<!--\s*ss-demo[ \t]*\n(?P<body>.*?)[ \t]*-->[ \t]*\n?",
    re.S,
)


def transform_demo_source(text: str) -> str:
    """Expand the hidden demo mount and strip the GitHub-only note."""
    text = SS_NOTE_RE.sub("", text)
    return SS_DEMO_RE.sub(lambda m: m.group("body"), text)


def replace_asset_tokens(text: str, page_docs_path: str) -> str:
    """Rewrite the __DEMO_ASSETS__ token with a relative
    path from the page's output directory to the staged `assets/` folder.

    Pages are nested at any depth (Chapters/<Cat>/<Sub>/<Page>.md), so the
    relative path is computed against the output directory (one level deeper
    than the source, thanks to use_directory_urls), not the source dir."""
    if "__DEMO_ASSETS__" not in text:
        return text
    from_out = page_output_base(page_docs_path)
    base = os.path.relpath("assets", from_out).replace(os.sep, "/")
    return text.replace("__DEMO_ASSETS__", base)


# --------------------------------------------------------------------------- #
# Demo container placeholder
# --------------------------------------------------------------------------- #
DEMO_MOUNT_RE = re.compile(
    r'<div class="(?P<cls>(?:wgpu|wgl)-demo)" id="(?P<id>[^"]+)">[^<]*</div>\n'
    r'(?P<scripts>(?:<script\b[^>]*>[^<]*</script>[ \t]*\n?)*)'
)


def transform_demo_mount(text: str) -> str:
    """Give every demo container a JS-free placeholder plus a load-failure hook.

    On a cold first visit the demo JS has to download before the card
    appears, so until then the container sits there as an invisible, 
    zero-height div - on a slow connection that reads as a broken page. 
    Injecting a visible placeholder (loading / no-JS / load-failed messages) 
    inside the container, and a load-failure hook on the demo script tags, 
    means the card never sits on an endless "Loading..." pulse: it degrades 
    to a readable terminal state instead.

    The backend's replaceChildren() removes the placeholder on mount, so the 
    page hands over to the live demo with no layout jump."""
    def repl(m: re.Match) -> str:
        ident = m.group("id")
        scripts = m.group("scripts")
        hook = (
            f"var d=document.getElementById('{ident}');"
            "if(d)d.classList.add('ss-demo-error')"
        )
        # every demo script tag gets the failure hook: whichever file fails
        # to load, the container flips to its terminal state
        scripts = re.sub(
            r'(<script\b[^>]*?)(>)',
            lambda sm: sm.group(1) + f' onerror="{hook}"' + sm.group(2),
            scripts,
        )
        placeholder = (
            '  <noscript><style>.ss-demo-loading,.ss-demo-failed{display:none}'
            '.ss-demo-noscript{display:flex}</style></noscript>\n'
            '  <span class="ss-demo-loading">Loading interactive demo\u2026</span>\n'
            '  <span class="ss-demo-failed">This interactive demo could not load.</span>\n'
            '  <span class="ss-demo-noscript">This interactive demo requires '
            'JavaScript.</span>'
        )
        return (
            f'<div class="{m.group("cls")}" id="{ident}">\n{placeholder}\n</div>\n'
            f'{scripts}'
        )
    return DEMO_MOUNT_RE.sub(repl, text)

# --------------------------------------------------------------------------- #
# Article transformation
# --------------------------------------------------------------------------- #
# --------------------------------------------------------------------------- #
# Shader code tabbed field
# --------------------------------------------------------------------------- #
SHADER_CODE_HEADING_RE = re.compile(
    r"^###[ \t]+(?P<engine>[A-Za-z0-9][A-Za-z0-9 .+\-]*?)[ \t]+Shader Code[ \t]*$",
    re.M,
)
FENCE_RE = re.compile(r"```(?P<lang>[\w-]*)[ \t]*\n(?P<code>.*?)```", re.S)


def _slug(engine: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", engine.lower()).strip("-")


def transform_shader_code_sections(text: str) -> str:
    """Rewrite every `### <Engine> Shader Code` section into a tabbed field.

    The tab bar shows one tab per engine (URP today; HDRP / Built-in / ...
    as they are added); each tab's panel holds that engine's fenced code
    block. Consecutive sections (only whitespace / dashes between them)
    collapse into a single tabbed field. A page whose section has no fenced
    code block is left untouched.

    The heading itself is removed: the tab bar replaces it, so the code no
    longer appears in the page table of contents either.

    Prose written between the heading and the fenced block (the intro to
    the code, e.g. "Three projections, normal weighted...") is emitted as
    a normal paragraph BEFORE the tabbed field, not inside the panel:
    it is page prose, not shader code.
    """
    matches = list(SHADER_CODE_HEADING_RE.finditer(text))
    if not matches:
        return text

    # Span of each section: heading start -> next heading (any level) or EOF.
    spans = []
    for m in matches:
        next_h = re.search(r"^#{1,6}[ \t]", text[m.end():], re.M)
        end = m.end() + next_h.start() if next_h else len(text)
        spans.append((m, end))

    # Group consecutive sections (only blank lines / dashes between them).
    groups = []
    cur = []
    prev_end = None
    for m, end in spans:
        if cur and re.sub(r"[\s\-]", "", text[prev_end:m.start()]) == "":
            cur.append((m, end))
        else:
            if cur:
                groups.append(cur)
            cur = [(m, end)]
        prev_end = end
    if cur:
        groups.append(cur)

    # Replace from the end of the text so earlier offsets stay valid.
    for group in sorted(groups, key=lambda g: -g[0][0].start()):
        first, last = group[0], group[-1]
        engines = [m.group("engine").strip() for m, _ in group]
        ids = [_slug(e) + "-" + str(i) for i, e in enumerate(engines)]

        panels = []
        intro_prose = ""
        for i, (m, end) in enumerate(group):
            body = text[m.end():end]
            fm = FENCE_RE.search(body)
            if not fm:
                # No fenced code block: leave the whole page untouched.
                return text
            prose_before = body[: fm.start()].strip("\n")
            prose_after = body[fm.end():].strip("\n")
            if i == 0:
                intro_prose = prose_before
            panel_md = ""
            panel_md += fm.group(0)
            if prose_after:
                panel_md += "\n\n" + prose_after
            hidden = "" if i == 0 else " hidden"
            active = " is-active" if i == 0 else ""
            panels.append(
                '<div class="ss-code-tabs__panel%s" role="tabpanel" id="ss-code-panel-%s" aria-labelledby="ss-code-tab-%s" markdown="1"%s>\n%s\n</div>'
                % (active, ids[i], ids[i], hidden, panel_md)
            )

        tabs = []
        for i, engine in enumerate(engines):
            selected = "true" if i == 0 else "false"
            active = " is-active" if i == 0 else ""
            tabs.append(
                '<button type="button" class="ss-code-tabs__tab%s" role="tab" id="ss-code-tab-%s" aria-selected="%s" aria-controls="ss-code-panel-%s">%s</button>'
                % (active, ids[i], selected, ids[i], engine)
            )

        data_engines = " ".join(sorted({e.lower() for e in engines}))
        widget = ""
        if intro_prose:
            widget += intro_prose + "\n\n"
        widget += (
            '<div class="ss-code-tabs" data-engines="%s" markdown="1">\n' % data_engines
            + '  <div class="ss-code-tabs__bar" role="tablist" aria-label="Shader code by engine">\n'
            + '    <span class="ss-code-tabs__caption">Shader code</span>\n'
            + "    " + "\n    ".join(tabs) + "\n  </div>\n"
            + "  " + "\n  ".join(panels) + "\n"
            + "</div>\n"
        )
        start = first[0].start()
        end_pos = last[1]
        text = text[:start] + widget + text[end_pos:]
    return text



def process_md(src: Path) -> str:
    raw = src.read_text(encoding="utf-8")
    stem = src.stem.replace("_", " ").strip()
    page_docs_path = rel_docs(src)

    # Drop a leading single H1 (the site name) to avoid a doubled title.
    lines = raw.splitlines()
    if lines and lines[0].startswith("# ") and not lines[0].startswith("##"):
        lines = lines[1:]
    body = "\n".join(lines)

    # Remove the first H2 (it becomes the frontmatter title).
    m = re.search(r"^##\s+.+?$", body, re.M)
    if m:
        body = body[: m.start()] + body[m.end():]
    body = body.lstrip("\n")

    title = full_title(raw, stem)
    desc = description(raw)

    front = "---\n"
    front += f"title: {yq(title)}\n"
    if desc:
        front += f"description: {yq(desc)}\n"
    front += "---\n\n"

    body = transform_demo_source(body)
    body = rewrite_urls(body, page_docs_path)
    body = replace_asset_tokens(body, page_docs_path)
    body = transform_demo_mount(body)
    body = transform_shader_code_sections(body)
    return front + body.rstrip() + "\n"


# --------------------------------------------------------------------------- #
# Navigation tree
# --------------------------------------------------------------------------- #
def build_tree(dir_rel: str, order: list | None = None) -> list:
    """Build nested nav nodes for a directory under Chapters/.

    `order` optionally pins a reading order for the category's direct files
    (by basename). Files not listed keep alphabetical order and sort after the
    pinned ones. Sub-sections always follow the files."""
    d = CHAPTERS / dir_rel if dir_rel else CHAPTERS
    if not d.exists():
        return []
    entries = sorted(d.iterdir(), key=lambda p: p.name.lower())
    file_nodes: list = []
    for f in entries:
        if f.is_file() and f.suffix.lower() == ".md":
            short = short_title(f.read_text(encoding="utf-8"), f.stem.replace("_", " "))
            file_nodes.append((short, rel_docs(f)))
    if order:
        pos = {name: i for i, name in enumerate(order)}
        file_nodes.sort(key=lambda n: pos.get(os.path.basename(n[1]), len(order)))
    nodes: list = list(file_nodes)
    for sub in (e for e in entries if e.is_dir()):
        children = build_tree(f"{dir_rel}/{sub.name}".strip("/"))
        if children:
            nodes.append((pretty(sub.name), children))
    return nodes


def collapse(nodes: list) -> list:
    """Flatten single-child sub-section chains for a cleaner nav."""
    if len(nodes) == 1 and isinstance(nodes[0][1], list):
        return collapse(nodes[0][1])
    return nodes


def emit_yaml(entries: list, indent: int) -> list:
    pad = " " * indent
    out: list = []
    for title, val in entries:
        if isinstance(val, list):
            out.append(f"{pad}- {yq(title)}:")
            out.extend(emit_yaml(val, indent + 4))
        else:
            out.append(f"{pad}- {yq(title)}: {yq(val)}")
    return out


def build_nav() -> list:
    nav: list = [("Home", "index.md")]
    for dir_name, label, _desc in CATEGORIES:
        nodes = collapse(build_tree(dir_name, order=CATEGORY_ORDER.get(dir_name)))
        if nodes:
            # the hub page (dir_name/index.md) is the section's index page;
            # with the navigation.indexes feature it renders as the section title link
            index_node = (label, f"{dir_name}/index.md")
            nav.append((label, [index_node] + nodes))
    return nav


def _ordered_files(dir_name: str) -> list:
    """A category's files in reading order.

    Uses CATEGORY_ORDER when set for that category; files not listed keep
    alphabetical order and come after the pinned ones. Otherwise plain
    alphabetical."""
    files = sorted(CHAPTERS.glob(f"{dir_name}/**/*.md"), key=lambda p: p.as_posix())
    order = CATEGORY_ORDER.get(dir_name)
    if order:
        pos = {name: i for i, name in enumerate(order)}
        files.sort(key=lambda p: (pos.get(p.name, len(order)), p.as_posix()))
    return files


def _direct_files(dir_name: str) -> list:
    """A category's direct .md files in reading order (CATEGORY_ORDER aware)."""
    d = CHAPTERS / dir_name
    order = CATEGORY_ORDER.get(dir_name)
    files = sorted(d.glob("*.md"), key=lambda p: p.name.lower())
    if order:
        pos = {name: i for i, name in enumerate(order)}
        files.sort(key=lambda p: (pos.get(p.name, len(order)), p.name.lower()))
    return files


def _sub_groups(dir_name: str) -> list:
    """Sub-section groups for a category: [(pretty name, [.md files]), ...],
    sub-sections in alphabetical order, files in alphabetical order."""
    d = CHAPTERS / dir_name
    groups = []
    for sub in sorted((e for e in d.iterdir() if e.is_dir()), key=lambda p: p.name.lower()):
        files = sorted(sub.rglob("*.md"), key=lambda p: p.as_posix())
        if files:
            groups.append((pretty(sub.name), files))
    return groups


def build_chapter_index(dir_name: str, label: str, desc: str) -> str:
    """Generate the hub page for a chapter: the chapter's scope plus its
    curated reading order, direct files first, sub-sections after."""
    from_dir = dir_name
    L: list = [
        "---",
        f"title: {yq(label)}",
        f"description: {yq(desc)}",
        "---",
        "",
        f"_{desc}_",
        "",
    ]
    direct = _direct_files(dir_name)
    for f in direct:
        name = short_title(f.read_text(encoding="utf-8"), f.stem.replace("_", " "))
        link = rel_link(from_dir, rel_docs(f))
        L.append(f"- [{name}]({link})")
    if direct:
        L.append("")
    for sub_name, files in _sub_groups(dir_name):
        L += [f"## {sub_name}", ""]
        names = disambiguate(
            [short_title(f.read_text(encoding="utf-8"), f.stem.replace("_", " ")) for f in files],
            [f.parent for f in files],
        )
        for f, name in zip(files, names):
            link = rel_link(from_dir, rel_docs(f))
            L.append(f"- [{name}]({link})")
        L.append("")
    return "\n".join(L) + "\n"


# --------------------------------------------------------------------------- #
# Landing page
# --------------------------------------------------------------------------- #
def build_index(changelog_html: str = "") -> str:
    L: list = []
    L += [
        "---",
        "title: Shader Story",
        "description: Free Unity URP and Godot shader tutorials and technical-art reference - "
        "HLSL functions, lighting models, patterns, noise, UV techniques, vertex animation and "
        "VFX shaders with live demos.",
        "hide_title: true",
        "ss_landing: true",
        "---",
        "",
        '<h1 class="ss-visually-hidden">Shader Story - Unity URP and Godot shader tutorials and technical-art reference</h1>',
        '<div class="ss-hero">',
        '<img src="Resources/Images/Github/ShaderStory_Github_Splash.jpg" alt="Shader Story">',
        "</div>",
        "",
        '> <span class="ss-quote">“When love and skill work together, expect a masterpiece.” - <em>John Ruskin</em></span>',
        "",
        "**Shader Story** is a free library of **Unity URP** and **Godot** shader tutorials and "
        "**technical-art** techniques: lighting models, texture and UV projections, "
        "procedural patterns, noise, vertex animation and VFX shaders, each paired with a "
        "**live visual demo** and ready-to-use shader code (Unity 6.0+ / URP 17.0+, "
        "Godot 4.x). It is a side project of "
        "[Decompiled Art](https://www.patreon.com/decompiled_art), bringing in-depth "
        "rendering insight into an accessible format, built for **learning**, **reference** "
        "and **hands-on experimentation**.",
        "",
        # One prominent CTA per view (UI Design Principles, ch. Buttons):
        # a single primary action, ~44px tall; the support badges below are
        # secondary and clearly so.
        '<div class="ss-ctas">',
        '  <a class="ss-btn ss-btn--primary" href="#library">Explore the library</a>',
        '  <a class="ss-btn ss-btn--ghost" href="https://github.com/DeGGeD/ShaderStory" '
        'target="_blank" rel="noopener">View source on GitHub</a>',
        "</div>",
        "",
        # Same support component as the chapter pages: one card, one style.
        '<div class="ss-support">',
        '  <p class="ss-support__title">Support Shader Story</p>',
        '  <p class="ss-support__text">Everything here is free to read. If it helps you, '
        'support the project on Patreon: the <strong>Decompiled Explorer</strong> tier gets '
        'the ready-to-run projects and demo scenes for Unity and Godot at each library drop, early access '
        'and a vote on the next topic. A coffee works too.</p>',
        '  <p class="ss-support__actions">',
        '    <a class="ss-btn" href="https://www.patreon.com/decompiled_art" '
        'target="_blank" rel="noopener">Support on Patreon</a>',
        '    <a class="ss-btn" href="https://www.buymeacoffee.com/shaderstory" '
        'target="_blank" rel="noopener">Buy me a Coffee</a>',
        '  </p>',
        '  <p class="ss-support__note">Your support helps keep this library open and free '
        'for everyone.</p>',
        '</div>',
        "",
    ]
    # Changelog foldouts: max 3 entries, newest first, newest unfolded.
    # Rendered by tools/check_changelog.py from site/changelog/*.md.
    if changelog_html:
        L += ["## Changelog", "", changelog_html, ""]
    L += [
        "## Library",
        "",
    ]

    for dir_name, label, desc in CATEGORIES:
        files = _ordered_files(dir_name)
        L.append(f"### {label}")
        L.append("")
        L.append(f"_{desc}_")
        L.append("")
        names = disambiguate(
            [f.stem.replace("_", " ").strip() for f in files],
            [f.parent for f in files],
        )
        for f, name in zip(files, names):
            link = rel_link(".", rel_docs(f))       # from root -> .md (MkDocs rewrites)
            L.append(f"- [{name}]({link})")
        L.append("")

    L += [
        "### Explore",
        "",
        "Browse the full library from the navigation on the left, or use the search box to jump "
        "straight to a function, lighting model, pattern or technique.",
        "",
    ]
    return "\n".join(L) + "\n"


# --------------------------------------------------------------------------- #
# Shared asset staging
# --------------------------------------------------------------------------- #
def stage_assets() -> int:
    """Copy the shared interactive-demo assets (webgpu-demo.js + per-page
    configs) into the staging tree. Only real files under site/assets/ are
    copied, so dev-only material never reaches the site."""
    if not ASSETS.exists():
        return 0
    copied = 0
    for src in sorted(ASSETS.rglob("*")):
        if not src.is_file():
            continue
        dst = DOCS / "assets" / src.relative_to(ASSETS)
        dst.parent.mkdir(parents=True, exist_ok=True)
        if not dst.exists() or dst.read_bytes() != src.read_bytes():
            shutil.copy2(src, dst)
            copied += 1
    return copied


# --------------------------------------------------------------------------- #
# Image staging
# --------------------------------------------------------------------------- #
def stage_images() -> int:
    copied = 0
    # 1) every image actually referenced in the articles
    for p in sorted(referenced_images):
        src = REPO / p
        if src.exists():
            dst = DOCS / p
            dst.parent.mkdir(parents=True, exist_ok=True)
            if not dst.exists():
                shutil.copy2(src, dst)
                copied += 1
    # 2) the GitHub branding set (splash + support badges) used by the landing page
    if GITHUB_IMG.exists():
        for src in sorted(GITHUB_IMG.iterdir()):
            if src.suffix.lower() in IMG_EXT:
                p = src.relative_to(REPO).as_posix()
                dst = DOCS / p
                dst.parent.mkdir(parents=True, exist_ok=True)
                if not dst.exists():
                    shutil.copy2(src, dst)
                    copied += 1
    return copied


# --------------------------------------------------------------------------- #
# Main
# --------------------------------------------------------------------------- #
def run_changelog_gate() -> str:
    """Run tools/check_changelog.py; returns the rendered foldouts HTML
    (empty string if there are no entries). Aborts the build on a gate
    failure so a bad entry can never reach the site."""
    import subprocess
    check = subprocess.run(
        [sys.executable, str(SITE / "tools" / "check_changelog.py")],
        capture_output=True, text=True)
    print(check.stdout.rstrip())
    if check.returncode != 0:
        sys.exit("error: changelog failed the humanizer gate; fix site/changelog/ entries")
    partial = SITE / "overrides" / "partials" / "changelog-foldouts.html"
    return partial.read_text(encoding="utf-8").strip() if partial.exists() else ""


def main() -> None:
    if not CHAPTERS.exists():
        sys.exit(f"error: {CHAPTERS} not found - is this run from inside the ShaderStory repo?")

    # 0) changelog gate: validates site/changelog/*.md and renders the
    #    foldouts partial used by the landing page.
    changelog_html = run_changelog_gate()

    # Fresh staging tree.
    if DOCS.exists():
        shutil.rmtree(DOCS)
    DOCS.mkdir(parents=True)

    # 1) articles
    md_files = sorted(CHAPTERS.rglob("*.md"))
    for f in md_files:
        out = DOCS / rel_docs(f)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(process_md(f), encoding="utf-8")

    # 2) landing page + per-chapter hub pages
    (DOCS / "index.md").write_text(build_index(changelog_html), encoding="utf-8")
    for dir_name, label, desc in CATEGORIES:
        idx = DOCS / dir_name / "index.md"
        idx.parent.mkdir(parents=True, exist_ok=True)
        idx.write_text(build_chapter_index(dir_name, label, desc), encoding="utf-8")

    # 3) images + shared interactive-demo assets
    nimg = stage_images()
    nassets = stage_assets()

    # 4) robots.txt -> point at the sitemap. MkDocs 1.6+ generates
    #    sitemap.xml natively (built-in theme template), so it exists in both
    #    local and deployed builds.
    robots = "User-agent: *\nAllow: /\n\nSitemap: https://DeGGeD.github.io/ShaderStory/sitemap.xml\n"
    (DOCS / "robots.txt").write_text(robots, encoding="utf-8")

    # 5) mkdocs.yml from template + nav.
    #    Replace the placeholder token only when it sits alone on a line, so a
    #    mention of the token inside a comment can never be corrupted.
    nav = build_nav()
    nav_block = "\n".join(emit_yaml(nav, 2))
    template = TEMPLATE.read_text(encoding="utf-8")
    # MkDocs 1.6 generates sitemap.xml natively; no plugin block to strip.
    yml, n = re.subn(r"(?m)^__NAV__\s*$", lambda _m: nav_block, template)
    if n != 1:
        print(f"  warning: expected exactly 1 nav placeholder, replaced {n}")
    GENERATED.write_text(yml, encoding="utf-8")

    print(f"✓ Built {len(md_files)} chapters + landing page from Chapters/")
    print(f"✓ Staged {nimg} image files under site/docs/")
    if nassets:
        print(f"✓ Staged {nassets} shared interactive-demo asset(s) under site/docs/assets/")
    print(f"✓ Wrote site/mkdocs.yml ({len(nav)} top-level nav entries)")
    print("✓ Sitemap: sitemap.xml generated natively by MkDocs 1.6 (robots.txt points at it)")
    print("  Links are relative, so the site works from /, a sub-path, or file://")
    print("  Next:  cd site && mkdocs serve   (or: ./preview.sh)")


if __name__ == "__main__":
    main()
