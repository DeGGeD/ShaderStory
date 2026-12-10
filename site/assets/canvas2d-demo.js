/* ============================================================================
   canvas2d-demo.js - shared 2D interactive demo backend (Shader Story)
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   ============================================================================
   The *common* half of every 2D interactive demo page. It knows nothing
   about any particular pattern, chapter or geometry - it only knows how to:

     - own a <canvas> + the 2D rendering context (grid, axes, object)
     - apply the page-provided affine transform to the object
     - render every frame, with a drag-to-translate + scroll-to-zoom camera
     - expose a property panel driven by the `properties` config
     - degrade gracefully when 2D canvas is unavailable

   The page-specific half is a small config object:
     site/assets/pages/<Name>.js  (transform math + property list)

   CONTRACT (both sides must agree):
   ------------------------------------------------------------------------
   createCanvas2DDemo(config)

   config = {
     root: '#selector' | HTMLElement,   // where the demo card is mounted
     properties: [                       // drives the panel + the shader
       { id: 'translateX',
         label: 'Translate X',
         type: 'slider' | 'checkbox' | 'select',
         min: -3, max: 3, step: 0.01,   // slider only
         options: ['TRS', 'TSR', ...],  // select only (stores the index)
         default: 0,
         suffix: '°' },                  // optional value-label suffix
     ],
     transform: (values) => ({ a, b, c, d, e, f }),
                                         // page-provided 2D affine matrix
                                         // x' = a*x + c*y + e
                                         // y' = b*x + d*y + f
     geometry: 'square',                 // built-in (default 'square')
     scene: { grid: true, axes: true, ghost: true, readout: true },
                                         // optional (all default true)
     drag: { translate: ['translateX', 'translateY'] },
                                         // optional: drag sets these
     animate: { property: 'rotation', toggle: 'animate', degreesPerSecond: 30 },
                                         // optional: auto-advance a slider
     title: 'Interactive demo',          // optional panel heading
     subtitle: '',                       // optional panel subtitle
     autoPauseOnReducedMotion: true,     // optional (default true)
   }

   The backend draws the object with the page-provided matrix, plus the
   ghost (identity-transform reference), grid, axes and a matrix readout.
   ============================================================================ */
(function () {
  'use strict';

  // The small math helpers are shared by every page config.

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  // Panel and shell UI: the DOM half every demo card shares.

  const STYLES = `
.wgl-demo {--wgl-accent:#3fd673;--wgl-accent-deep:#0a6b47;--wgl-ink:#101823;--wgl-ink-rgb:16,24,35;--wgl-paper:#f6f8fa;--wgl-code:#0d1320;--wgl-radius:14px;--wgl-shadow:0 6px 20px rgba(0,0,0,.35),0 18px 48px rgba(0,0,0,.45);box-sizing:border-box;margin:1.4rem 0 1.8rem;border:1px solid rgba(var(--wgl-ink-rgb),.16);border-radius:var(--wgl-radius);overflow:hidden;background:var(--wgl-code);box-shadow:var(--wgl-shadow);color:var(--wgl-ink)}
.wgl-demo *,.wgl-demo *::before,.wgl-demo *::after {box-sizing:border-box}
.wgl-demo .wgl-shell {display:grid;grid-template-columns:minmax(0,1fr) 272px;align-items:stretch}
.wgl-demo .wgl-viewport {position:relative;min-height:340px;background:radial-gradient(120% 90% at 50% 18%,#1a2940 0%,#0d1320 62%,#090e1a 100%)}
.wgl-demo .wgl-viewport canvas {position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}
.wgl-demo .wgl-viewport canvas.wgl-dragging {cursor:grabbing}
.wgl-demo .wgl-hint {position:absolute;left:12px;bottom:10px;font-size:.7rem;letter-spacing:.02em;color:rgba(228,236,245,.55);pointer-events:none;user-select:none}
.wgl-demo .wgl-panel {background:var(--wgl-paper);border-left:1px solid rgba(var(--wgl-ink-rgb),.12);padding:.8rem .75rem .85rem;display:flex;flex-direction:column;gap:.55rem;overflow-y:auto;scrollbar-width:thin}
.wgl-demo .wgl-panel-head h3 {margin:0;font-size:.76rem;letter-spacing:.08em;text-transform:uppercase;color:var(--wgl-accent-deep);font-weight:700}
.wgl-demo .wgl-panel-head p {margin:.25rem 0 0;font-size:.7rem;line-height:1.45;color:rgba(var(--wgl-ink-rgb),.78)}
.wgl-demo .wgl-badge {display:inline-flex;align-items:center;gap:.35rem;font-size:.62rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--wgl-accent-deep);margin-bottom:.3rem}
.wgl-demo .wgl-badge::before {content:"";width:.42rem;height:.42rem;border-radius:50%;background:var(--wgl-accent);box-shadow:0 0 0 3px rgba(63,214,115,.22);animation:wgl-pulse 1.6s ease-in-out infinite}
@keyframes wgl-pulse{0%,100%{box-shadow:0 0 0 3px rgba(63,214,115,.22)}50%{box-shadow:0 0 0 5px rgba(63,214,115,.1)}}
.wgl-demo .wgl-props {display:flex;flex-direction:column;gap:.5rem}
.wgl-demo .wgl-prop {display:flex;flex-direction:column;gap:.22rem;cursor:pointer}
.wgl-demo .wgl-prop-label {display:flex;justify-content:space-between;align-items:baseline;font-size:.74rem;font-weight:600;color:var(--wgl-ink);gap:.4rem}
.wgl-demo .wgl-prop-value {font-variant-numeric:tabular-nums;font-weight:700;color:var(--wgl-accent-deep);font-size:.7rem}
.wgl-demo .wgl-prop input[type="range"] {-webkit-appearance:none;appearance:none;width:100%;height:3.5px;border-radius:999px;background:rgba(var(--wgl-ink-rgb),.22);outline:none;cursor:pointer}
.wgl-demo .wgl-prop input[type="range"]::-webkit-slider-thumb {-webkit-appearance:none;appearance:none;width:14px;height:14px;border-radius:50%;background:var(--wgl-accent);border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);cursor:grab}
.wgl-demo .wgl-prop input[type="range"]::-moz-range-thumb {width:12px;height:12px;border-radius:50%;background:var(--wgl-accent);border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);cursor:grab}
.wgl-demo .wgl-prop input[type="range"]:focus-visible {outline:2px solid var(--wgl-accent-deep);outline-offset:4px}
.wgl-demo .wgl-prop.wgl-checkbox {flex-direction:row;align-items:center;gap:.45rem;user-select:none;cursor:pointer}
.wgl-demo .wgl-prop input[type="checkbox"] {position:absolute;opacity:0;width:0;height:0}
.wgl-demo .wgl-checkbox-box {width:.95rem;height:.95rem;flex:0 0 auto;border-radius:.28rem;border:1.5px solid rgba(var(--wgl-ink-rgb),.45);background:#fff;display:inline-flex;align-items:center;justify-content:center;transition:background .15s ease,border-color .15s ease}
.wgl-demo .wgl-prop input[type="checkbox"]:checked + .wgl-checkbox-box {background:var(--wgl-accent);border-color:var(--wgl-accent)}
.wgl-demo .wgl-prop input[type="checkbox"]:checked + .wgl-checkbox-box::after {content:"";width:.4rem;height:.4rem;background:#fff;border-radius:.1rem}
.wgl-demo .wgl-prop input[type="checkbox"]:focus-visible + .wgl-checkbox-box {outline:2px solid var(--wgl-accent-deep);outline-offset:3px}
.wgl-demo .wgl-checkbox-text {font-size:.76rem;font-weight:600;color:var(--wgl-ink);letter-spacing:.01em}
.wgl-demo .wgl-select {display:flex;flex-wrap:wrap;gap:.3rem}
.wgl-demo .wgl-select-btn {flex:1 1 30%;font-family:inherit;font-size:.64rem;font-weight:700;letter-spacing:.05em;padding:.32rem .2rem;border-radius:.45rem;border:1px solid rgba(var(--wgl-ink-rgb),.22);background:#fff;color:var(--wgl-ink);cursor:pointer;transition:background .15s ease,border-color .15s ease,box-shadow .15s ease}
.wgl-demo .wgl-select-btn:hover {border-color:rgba(var(--wgl-ink-rgb),.42)}
.wgl-demo .wgl-select-btn[aria-pressed="true"] {background:var(--wgl-accent);border-color:var(--wgl-accent);color:#062b18;box-shadow:0 1px 6px rgba(63,214,115,.45)}
.wgl-demo .wgl-select-btn:focus-visible {outline:2px solid var(--wgl-accent-deep);outline-offset:2px}
.wgl-demo .wgl-matrix {margin:0;padding:.45rem .5rem;border:1px solid rgba(var(--wgl-ink-rgb),.14);border-radius:.55rem;background:#fff;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.68rem;font-weight:500;line-height:1.5;color:var(--wgl-ink);white-space:pre;overflow-x:auto}
.wgl-demo .wgl-matrix-label {font-size:.64rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--wgl-accent-deep);margin-bottom:.25rem}
.wgl-demo .wgl-actions {display:flex;gap:.4rem;flex-wrap:wrap;border-top:1px solid rgba(var(--wgl-ink-rgb),.14);padding-top:.6rem;margin-top:auto}
.wgl-demo .wgl-btn {font-family:inherit;font-size:.7rem;font-weight:600;letter-spacing:.02em;color:var(--wgl-ink);background:#fff;border:1px solid rgba(var(--wgl-ink-rgb),.22);border-radius:.5rem;padding:.32rem .55rem;cursor:pointer;transition:transform .15s ease,box-shadow .15s ease,border-color .15s ease}
.wgl-demo .wgl-btn:hover {transform:translateY(-1px);box-shadow:0 2px 8px rgba(0,0,0,.18);border-color:rgba(var(--wgl-ink-rgb),.38)}
.wgl-demo .wgl-btn:active {transform:translateY(0)}
.wgl-demo .wgl-btn:focus-visible {outline:2px solid var(--wgl-accent-deep);outline-offset:2px}
.wgl-demo .wgl-status {position:absolute;top:10px;left:10px;z-index:2;max-width:calc(100% - 20px);font-size:.68rem;line-height:1.45;color:rgba(228,236,245,.85);background:rgba(13,19,32,.55);border:1px solid rgba(255,255,255,.14);border-radius:.55rem;padding:.28rem .5rem;pointer-events:none;word-break:break-word;backdrop-filter:blur(4px)}
.wgl-demo .wgl-status--ok {color:#9df0b8;border-color:rgba(63,214,115,.45)}
.wgl-demo .wgl-status--paused {color:rgba(228,236,245,.85);border-color:rgba(255,255,255,.18)}
.wgl-demo .wgl-status--error {color:#ffb4ab;border-color:rgba(255,120,100,.5);font-weight:600}
.wgl-demo .wgl-fallback {padding:2rem 1.4rem;text-align:center;font-size:.85rem;line-height:1.55;color:rgba(228,236,245,.92)}
.wgl-demo .wgl-fallback strong {display:block;font-size:.95rem;color:#fff;margin-bottom:.35rem}
.wgl-demo .wgl-fallback code {background:rgba(255,255,255,.12);border-radius:.35rem;padding:.1rem .35rem;font-size:.8em}
@media (max-width:760px){.wgl-demo .wgl-shell{grid-template-columns:1fr}.wgl-demo .wgl-panel{border-left:none;border-top:1px solid rgba(var(--wgl-ink-rgb),.12);max-height:none}.wgl-demo .wgl-viewport{min-height:300px}}
@media (prefers-reduced-motion:reduce){.wgl-demo *,.wgl-demo *::before,.wgl-demo *::after{transition:none!important;animation:none!important}}
`;

  function injectStyles() {
    if (document.getElementById('wgl-demo-styles')) return;
    const style = document.createElement('style');
    style.id = 'wgl-demo-styles';
    style.textContent = STYLES;
    document.head.appendChild(style);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function renderFallback(root, title, body) {
    // Styles must exist before the card is built, whatever path we arrive from.
    injectStyles();
    root.classList.add('wgl-demo');
    root.replaceChildren();
    const fallback = el('div', 'wgl-fallback');
    fallback.appendChild(el('strong', null, title));
    fallback.appendChild(el('span', null, body));
    root.appendChild(fallback);
  }

  function formatValue(v, step, suffix) {
    const decimals = step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
    return v.toFixed(decimals) + (suffix || '');
  }

  function formatMatrix(M) {
    const r = (n) => n.toFixed(2);
    return [
      `[${r(M.a)}  ${r(M.c)}  ${r(M.e)}]`,
      `[${r(M.b)}  ${r(M.d)}  ${r(M.f)}]`,
      `[0.00  0.00  1.00]`,
    ].join('\n');
  }

  // Main entry point; page configs call this with their own shaders.

  function createCanvas2DDemo(config) {
    if (!config || !Array.isArray(config.properties) || typeof config.transform !== 'function') {
      console.error('[canvas2d-demo] config must include properties + transform()');
      return;
    }
    const root = typeof config.root === 'string' ? document.querySelector(config.root) : config.root;
    if (!root) {
      console.error('[canvas2d-demo] root element not found:', config.root);
      return;
    }

    const props = config.properties;
    for (const p of props) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(p.id)) {
        console.error('[canvas2d-demo] property id must be a valid identifier:', p.id);
        return;
      }
      if (p.type === 'select' && !Array.isArray(p.options)) {
        console.error('[canvas2d-demo] select property needs options[]:', p.id);
        return;
      }
      if (p.type === 'slider' && (p.min === undefined || p.max === undefined)) {
        console.error('[canvas2d-demo] slider property needs min/max:', p.id);
        return;
      }
    }

    const values = {};
    props.forEach((p) => {
      if (p.default !== undefined) {
        values[p.id] = p.type === 'checkbox' ? (p.default ? 1 : 0) : p.default;
      } else if (p.type === 'checkbox') values[p.id] = 0;
      else if (p.type === 'select') values[p.id] = 0;
      else values[p.id] = (p.min + p.max) / 2;
    });

    const reducedMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const autoPause = config.autoPauseOnReducedMotion !== false;

    const scene = Object.assign({ grid: true, axes: true, ghost: true, readout: true }, config.scene || {});
    const animate = config.animate || null;
    const drag = config.drag || null;
    const dragProps = drag && Array.isArray(drag.translate) ? drag.translate : [];
    const title = config.title || 'Interactive demo';
    const subtitle = config.subtitle || '';
    const objectSize = (config.geometryOptions && config.geometryOptions.size) || 1.4;

    // A self-diagnosing status badge overlays the viewport so failures stay visible.
    let statusEl = null;
    function setStatus(text, kind) {
      if (!statusEl) return;
      statusEl.textContent = text;
      statusEl.className = 'wgl-status wgl-status--viewport' + (kind ? ' wgl-status--' + kind : '');
    }
    function showStatus() {
      statusEl = root.querySelector('.wgl-status--viewport');
    }

    // The shell holds the viewport, canvas, status badge and property panel.
    injectStyles();
    root.classList.add('wgl-demo');
    root.replaceChildren();

    const shell = el('div', 'wgl-shell');
    const viewport = el('div', 'wgl-viewport');
    const canvas = el('canvas');
    const hint = el('div', 'wgl-hint', 'Drag to move · scroll to zoom');
    const status = el('div', 'wgl-status wgl-status--viewport', 'Initializing 2D demo…');
    viewport.appendChild(canvas);
    viewport.appendChild(hint);
    viewport.appendChild(status);
    const panel = el('aside', 'wgl-panel');

    const head = el('div', 'wgl-panel-head');
    head.appendChild(el('div', 'wgl-badge', 'Live'));
    head.appendChild(el('h3', null, title));
    if (subtitle) head.appendChild(el('p', null, subtitle));
    panel.appendChild(head);

    const propsWrap = el('div', 'wgl-props');
    panel.appendChild(propsWrap);

    let matrixBlock = null;
    let matrixText = null;
    if (scene.readout) {
      matrixBlock = el('div', 'wgl-matrix-label', 'Matrix');
      matrixText = el('pre', 'wgl-matrix', '');
      panel.appendChild(matrixBlock);
      panel.appendChild(matrixText);
    }

    const actions = el('div', 'wgl-actions');
    const pauseBtn = el('button', 'wgl-btn', 'Pause');
    pauseBtn.type = 'button';
    const resetViewBtn = el('button', 'wgl-btn', 'Reset view');
    resetViewBtn.type = 'button';
    const resetValBtn = el('button', 'wgl-btn', 'Reset values');
    resetValBtn.type = 'button';
    actions.appendChild(pauseBtn);
    actions.appendChild(resetViewBtn);
    actions.appendChild(resetValBtn);
    panel.appendChild(actions);

    shell.appendChild(viewport);
    shell.appendChild(panel);
    root.appendChild(shell);
    showStatus();

    // Property controls: one row per config property, wired into the uniforms.
    const ui = {};   // id -> { input, output } | { group } | { input }
    for (const p of props) {
      const row = el('label', 'wgl-prop' + (p.type === 'checkbox' ? ' wgl-checkbox' : ''));
      if (p.type === 'checkbox') {
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = Boolean(values[p.id]);
        input.setAttribute('aria-label', p.label);
        const box = el('span', 'wgl-checkbox-box');
        const text = el('span', 'wgl-checkbox-text', p.label);
        row.appendChild(input);
        row.appendChild(box);
        row.appendChild(text);
        input.addEventListener('change', () => {
          values[p.id] = input.checked ? 1 : 0;
        });
        ui[p.id] = { input };
      } else if (p.type === 'select') {
        row.appendChild(el('span', 'wgl-prop-label', p.label));
        const group = el('div', 'wgl-select');
        p.options.forEach((opt, i) => {
          const btn = el('button', 'wgl-select-btn', opt);
          btn.type = 'button';
          btn.setAttribute('aria-pressed', String(values[p.id] === i));
          btn.addEventListener('click', () => {
            values[p.id] = i;
            group.querySelectorAll('.wgl-select-btn').forEach((b, j) => {
              b.setAttribute('aria-pressed', String(j === i));
            });
          });
          group.appendChild(btn);
        });
        row.appendChild(group);
        ui[p.id] = { group };
      } else {
        const label = el('span', 'wgl-prop-label');
        label.appendChild(el('span', null, p.label));
        const output = el('output', 'wgl-prop-value', formatValue(values[p.id], p.step || 0.01, p.suffix));
        label.appendChild(output);
        const input = document.createElement('input');
        input.type = 'range';
        input.min = String(p.min);
        input.max = String(p.max);
        input.step = String(p.step || 0.01);
        input.value = String(values[p.id]);
        input.setAttribute('aria-label', p.label);
        input.addEventListener('input', () => {
          const v = parseFloat(input.value);
          values[p.id] = v;
          output.textContent = formatValue(v, p.step || 0.01, p.suffix);
        });
        row.appendChild(label);
        row.appendChild(input);
        ui[p.id] = { input, output };
      }
      propsWrap.appendChild(row);
    }

    // Camera state and the framing math that keeps the object on screen.
    const camera = { scale: 64 };           // pixels per world unit
    const defaultCamera = Object.assign({}, camera);
    let dpr = 1;
    let viewW = 1;
    let viewH = 1;
    let cx = 0;
    let cy = 0;

    function resize() {
      const rect = viewport.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewW = Math.max(1, Math.round(rect.width * dpr));
      viewH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== viewW || canvas.height !== viewH) {
        canvas.width = viewW;
        canvas.height = viewH;
      }
      cx = viewW / 2;
      cy = viewH / 2;
    }

    function worldToScreen(x, y) {
      return [cx + x * camera.scale * dpr, cy - y * camera.scale * dpr];
    }

    function screenToWorld(px, py) {
      return [(px - cx) / (camera.scale * dpr), (cy - py) / (camera.scale * dpr)];
    }

    // 2D state: pan and zoom while the view stays flat.
    let ctx = null;
    let rafId = 0;
    let running = true;
    let paused = reducedMotion && autoPause;
    let time = 0;
    let last = 0;
    let firstFrameLogged = false;

    // Events: pointer and wheel input drive the camera and zoom.
    let dragging = false;
    let lastPointer = { x: 0, y: 0 };

    canvas.addEventListener('pointerdown', (e) => {
      if (!dragProps.length) return;
      dragging = true;
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add('wgl-dragging');
      lastPointer = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dxPx = e.clientX - lastPointer.x;
      const dyPx = e.clientY - lastPointer.y;
      lastPointer = { x: e.clientX, y: e.clientY };
      // Convert the CSS pixel delta into world units; y flips on screen.
      const dx = dxPx / camera.scale;
      const dy = -dyPx / camera.scale;
      const [tx, ty] = dragProps;
      const setProp = (id, delta) => {
        const prop = props.find((p) => p.id === id);
        const u = ui[id];
        if (!prop || !u || !u.input) return;
        values[id] = clamp((values[id] || 0) + delta, prop.min, prop.max);
        u.input.value = String(values[id]);
        u.output.textContent = formatValue(values[id], prop.step || 0.01, prop.suffix);
      };
      setProp(tx, dx);
      if (ty) setProp(ty, dy);
    });
    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      canvas.classList.remove('wgl-dragging');
      try { canvas.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      camera.scale = clamp(camera.scale * (1 + e.deltaY * 0.001), 28, 180);
    }, { passive: false });

    function resetCamera() {
      camera.scale = defaultCamera.scale;
    }

    function resetValues() {
      for (const p of props) {
        if (p.default !== undefined) {
          values[p.id] = p.type === 'checkbox' ? (p.default ? 1 : 0) : p.default;
        } else if (p.type === 'checkbox') values[p.id] = 0;
        else if (p.type === 'select') values[p.id] = 0;
        else values[p.id] = (p.min + p.max) / 2;
        const u = ui[p.id];
        if (!u) continue;
        if (p.type === 'checkbox' && u.input) {
          u.input.checked = Boolean(values[p.id]);
        } else if (p.type === 'select' && u.group) {
          u.group.querySelectorAll('.wgl-select-btn').forEach((b, j) => {
            b.setAttribute('aria-pressed', String(j === values[p.id]));
          });
        } else if (u.input && u.output) {
          u.input.value = String(values[p.id]);
          u.output.textContent = formatValue(values[p.id], p.step || 0.01, p.suffix);
        }
      }
      time = 0;
    }

    function togglePause() {
      paused = !paused;
      pauseBtn.textContent = paused ? 'Play' : 'Pause';
      pauseBtn.setAttribute('aria-pressed', String(paused));
      setStatus(paused ? 'Paused' : 'Rendering ✓', paused ? 'paused' : 'ok');
    }

    pauseBtn.addEventListener('click', togglePause);
    resetViewBtn.addEventListener('click', resetCamera);
    resetValBtn.addEventListener('click', resetValues);

    // Initialization: create the device, buffers and pipeline, then start rendering.
    try {
      ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('getContext("2d") returned null');

      setStatus(paused ? 'Paused' : 'Rendering…', paused ? 'paused' : 'ok');

      const observer = new ResizeObserver(resize);
      observer.observe(viewport);
      resize();
      pauseBtn.textContent = paused ? 'Play' : 'Pause';
      pauseBtn.setAttribute('aria-pressed', String(paused));
      last = 0;
      rafId = requestAnimationFrame(frame);

      window.addEventListener('pagehide', () => {
        running = false;
        if (rafId) cancelAnimationFrame(rafId);
        observer.disconnect();
      });

      return;
    } catch (err) {
      console.error('[canvas2d-demo]', err);
      setStatus('Error: ' + (err && err.message ? err.message : String(err)), 'error');
      renderFallback(root, 'Interactive demo failed to start', 'Error: ' + (err && err.message ? err.message : String(err)));
      return;
    }

    // Drawing order: background, grid, axes, the ghost, the object and the readout.

    function draw() {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // The background fill paints the viewport before the scene draws.
      ctx.fillStyle = '#0d1320';
      ctx.fillRect(0, 0, w, h);

      const scale = camera.scale * dpr;
      const half = Math.max(w, h) / scale / 2 + 1;

      // The unit grid is drawn behind the object as a reference.
      if (scene.grid) {
        ctx.strokeStyle = 'rgba(228, 236, 245, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = -Math.floor(half); i <= Math.floor(half); i++) {
          const [x1, y1] = worldToScreen(i, -half);
          const [x2, y2] = worldToScreen(i, half);
          ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
          const [x3, y3] = worldToScreen(-half, i);
          const [x4, y4] = worldToScreen(half, i);
          ctx.moveTo(x3, y3); ctx.lineTo(x4, y4);
        }
        ctx.stroke();
      }

      // World axes are drawn through the origin as a reference.
      if (scene.axes) {
        ctx.lineWidth = 2;
        // The X axis line runs horizontally through the world origin.
        ctx.strokeStyle = '#e05348';
        ctx.beginPath();
        const [ax1, ay1] = worldToScreen(-half, 0);
        const [ax2, ay2] = worldToScreen(half, 0);
        ctx.moveTo(ax1, ay1); ctx.lineTo(ax2, ay2);
        ctx.stroke();
        // The Y axis line runs vertically through the world origin.
        ctx.strokeStyle = '#4ad85c';
        ctx.beginPath();
        const [ay1b, ay2b] = worldToScreen(0, -half);
        const [ay1c, ay2c] = worldToScreen(0, half);
        ctx.moveTo(ay1b, ay2b); ctx.lineTo(ay1c, ay2c);
        ctx.stroke();
      }

      // A ghost of the object shows where the identity transform lands.
      const M = config.transform(values);
      if (scene.ghost) {
        drawSquare(ctx, { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, objectSize, {
          fill: 'rgba(228,236,245,0.06)',
          stroke: 'rgba(228,236,245,0.4)',
          lineWidth: 1.5,
          dash: [6, 5],
          pivot: false,
          tick: false,
        });
      }

      // The transformed object itself is drawn through the page matrix.
      drawSquare(ctx, M, objectSize, {
        fill: '#e0a458',
        stroke: 'rgba(255,255,255,0.65)',
        lineWidth: 2,
        dash: null,
        pivot: true,
        tick: true,
      });

      // The matrix readout lists the current affine values as text.
      if (matrixText && M) {
        matrixText.textContent = formatMatrix(M);
      }
    }

    function drawSquare(ctx, M, size, style) {
      const s = size / 2;
      const corners = [
        [-s, -s], [s, -s], [s, s], [-s, s],
      ].map(([x, y]) => [M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f]);

      ctx.save();
      if (style.dash) ctx.setLineDash(style.dash);
      ctx.beginPath();
      corners.forEach(([x, y], i) => {
        const [sx, sy] = worldToScreen(x, y);
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      if (style.fill) {
        ctx.fillStyle = style.fill;
        ctx.fill();
      }
      ctx.strokeStyle = style.stroke;
      ctx.lineWidth = style.lineWidth;
      ctx.stroke();
      ctx.setLineDash([]);

      if (style.pivot) {
        // pivot = transformed origin (a*0 + c*0 + e, b*0 + d*0 + f)
        const [px, py] = worldToScreen(M.e, M.f);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px - 8, py); ctx.lineTo(px + 8, py);
        ctx.moveTo(px, py - 8); ctx.lineTo(px, py + 8);
        ctx.stroke();
      }

      if (style.tick) {
        // An orientation dot marks the top-left corner of the object.
        const [tx, ty] = worldToScreen(
          M.a * -s + M.c * s + M.e,
          M.b * -s + M.d * s + M.f
        );
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(tx, ty, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // The frame loop advances time and repaints while the demo runs.

    function frame(now) {
      if (!running) return;
      if (!paused && last) {
        const dt = Math.min((now - last) / 1000, 0.1);
        time += dt;
        if (animate && values[animate.toggle]) {
          const cur = values[animate.property] || 0;
          const next = (cur + dt * animate.degreesPerSecond) % 360;
          values[animate.property] = next;
          const u = ui[animate.property];
          const prop = props.find((p) => p.id === animate.property);
          if (u && u.input && u.output && prop) {
            u.input.value = String(next);
            u.output.textContent = formatValue(next, prop.step || 0.01, prop.suffix);
          }
        }
      }
      last = now;
      draw();
      if (!firstFrameLogged) {
        firstFrameLogged = true;
        setStatus(paused ? 'Paused' : 'Rendering ✓', paused ? 'paused' : 'ok');
      }
      rafId = requestAnimationFrame(frame);
    }
  }

  window.createCanvas2DDemo = createCanvas2DDemo;
})();
