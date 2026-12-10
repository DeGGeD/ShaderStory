/* ============================================================================
   webgl-demo.js - shared WebGL interactive demo backend (Shader Story)
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   ============================================================================
   This file is the *common* half of every WebGL interactive demo page. It
   knows nothing about any particular pattern, shader or chapter - it only
   knows how to:

     - own a <canvas> + the WebGL pipeline (uniforms, camera, grid, axes)
     - generate built-in geometry ('cube' | 'plane')
     - render it every frame, with an orbit camera (drag = orbit, scroll = zoom)
     - expose a property panel driven by the `properties` config
     - degrade gracefully when WebGL is unavailable

   The page-specific half is a small config object:
     site/assets/pages/<Name>.js  (shader representation + property list)

   CONTRACT (both sides must agree):
   ------------------------------------------------------------------------
   createWebGLDemo(config)

   config = {
     root: '#selector' | HTMLElement,   // where the demo card is mounted
     geometry: 'cube' | 'plane',        // optional (default 'cube')
     geometryOptions: { size: 1.5 },     // optional, per-geometry knobs
     properties: [                       // drives the panel + uniforms
       { id: 'amplitude',                // valid GLSL identifier (used as u_<id>)
         label: 'Amplitude',
         type: 'slider' | 'checkbox' | 'select',
         min: 0, max: 1, step: 0.01,     // slider only
         options: ['TRS', 'TSR', ...],  // select only (stores the index)
         default: 0.2,
         suffix: '°' },                  // optional value-label suffix
     ],
     shaders: {
       // GLSL ES 1.00 vertex code. Must define:
       //   vec4 vertexMain(vec3 position, vec3 normal, vec2 uv)
       // Accessible from inside: u_time (seconds), u_<id> (one f32 per
       // property, checkbox = 0.0/1.0, select = option index), u_viewProj
       // (mat4) and u_eye (vec3). It sets the backend varyings
       // vWorldPos / vNormalWS / vUV and returns the clip-space position.
       // Do NOT redefine varyings/attributes - the backend provides them.
       vertex: `...`,
       // GLSL ES 1.00 fragment code. Must define:
       //   vec4 fragmentMain(vec3 worldPos, vec3 normalWS, vec2 uv)
       fragment: `...`,
     },
     scene: { grid: true, axes: true },  // optional (both default true)
     animate: { property: 'rotationY', toggle: 'animate', degreesPerSecond: 30 },
                                         // optional: auto-advance a slider
     title: 'Interactive demo',          // optional panel heading
     subtitle: '',                       // optional panel subtitle
     autoPauseOnReducedMotion: true,     // optional (default true)
   }

   The backend assembles both shader stages as
     <prelude: uniforms + varyings> + page code + entry point
   so page shaders stay readable and never touch pipeline plumbing.
   ============================================================================ */
(function () {
  'use strict';

  // The small math helpers below use column-major matrices to match WGSL.

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }; }
  function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
  function cross(a, b) {
    return {
      x: a.y * b.z - a.z * b.y,
      y: a.z * b.x - a.x * b.z,
      z: a.x * b.y - a.y * b.x,
    };
  }
  function norm(v) {
    const len = Math.hypot(v.x, v.y, v.z) || 1;
    return { x: v.x / len, y: v.y / len, z: v.z / len };
  }

  function perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2);
    const nf = 1 / (near - far);
    // column-major, OpenGL clip space (NDC z in [-1, 1])
    // col2 = (0, 0, (far+near)/(near-far), -1), col3 = (0, 0, 2*far*near/(near-far), 0)
    return [
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0,
    ];
  }

  function lookAt(eye, target, up) {
    // lookAt builds its basis from the eye direction: z = normalize(eye - target).
    const z = norm(sub(eye, target));
    const x = norm(cross(up, z));
    const y = cross(z, x);
    return [
      x.x, y.x, z.x, 0,
      x.y, y.y, z.y, 0,
      x.z, y.z, z.z, 0,
      -dot(x, eye), -dot(y, eye), -dot(z, eye), 1,
    ];
  }

  function matMul(a, b) {
    // column-major: out[i + 4*j] = sum_k a[i + 4*k] * b[k + 4*j]
    const out = new Array(16);
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) {
        out[i + 4 * j] = a[i + 4 * 0] * b[0 + 4 * j]
                       + a[i + 4 * 1] * b[1 + 4 * j]
                       + a[i + 4 * 2] * b[2 + 4 * j]
                       + a[i + 4 * 3] * b[3 + 4 * j];
      }
    }
    return out;
  }

  function identity() {
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  }

  // Geometry generation: a subdivided plane carrying position, normal and uv.

  function createCubeGeometry(size) {
    const s = size / 2;
    const faces = [
      { n: [1, 0, 0], v: [[s, -s, -s], [s, s, -s], [s, s, s], [s, -s, s]] },
      { n: [-1, 0, 0], v: [[-s, -s, s], [-s, s, s], [-s, s, -s], [-s, -s, -s]] },
      { n: [0, 1, 0], v: [[-s, s, -s], [s, s, -s], [s, s, s], [-s, s, s]] },
      { n: [0, -1, 0], v: [[-s, -s, s], [s, -s, s], [s, -s, -s], [-s, -s, -s]] },
      { n: [0, 0, 1], v: [[-s, -s, s], [s, -s, s], [s, s, s], [-s, s, s]] },
      { n: [0, 0, -1], v: [[s, -s, -s], [-s, -s, -s], [-s, s, -s], [s, s, -s]] },
    ];
    const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const verts = [];
    const indices = [];
    for (const f of faces) {
      const base = verts.length / 8;
      for (let i = 0; i < f.v.length; i++) {
        const [x, y, z] = f.v[i];
        verts.push(x, y, z, f.n[0], f.n[1], f.n[2], uv[i][0], uv[i][1]);
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    return { verts: new Float32Array(verts), indices: new Uint16Array(indices), indexType: 'u16' };
  }

  function createPlaneGeometry(width, depth, segments) {
    const segs = Math.max(8, segments | 0);
    const verts = [];
    const indices = [];
    for (let iy = 0; iy <= segs; iy++) {
      for (let ix = 0; ix <= segs; ix++) {
        const x = -width / 2 + (ix / segs) * width;
        const z = -depth / 2 + (iy / segs) * depth;
        verts.push(x, 0, z, 0, 1, 0, ix / segs, iy / segs);
      }
    }
    for (let iy = 0; iy < segs; iy++) {
      for (let ix = 0; ix < segs; ix++) {
        const a = iy * (segs + 1) + ix;
        const b = a + 1;
        const c = a + segs + 1;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    return { verts: new Float32Array(verts), indices: new Uint32Array(indices), indexType: 'u32' };
  }

  function buildGeometry(name, options) {
    const opts = options || {};
    if (name === 'plane') {
      return createPlaneGeometry(opts.width || 4, opts.depth || 4, opts.segments || 64);
    }
    return createCubeGeometry(opts.size || 1.5);
  }

  // grid + world axes as one LineSegments buffer (positions + colors)
  const GRID_Y = -1.15;
  const GRID_HALF = 4;
  const AXIS_HALF = 3;

  function buildSceneGeometry() {
    const verts = [];
    const pushSegment = (x1, y1, z1, x2, y2, z2, r, g, b) => {
      verts.push(x1, y1, z1, r, g, b, x2, y2, z2, r, g, b);
    };
    const gridColor = [0.30, 0.36, 0.48];
    for (let i = -GRID_HALF; i <= GRID_HALF + 0.001; i += 0.5) {
      pushSegment(i, GRID_Y, -GRID_HALF, i, GRID_Y, GRID_HALF, ...gridColor);
      pushSegment(-GRID_HALF, GRID_Y, i, GRID_HALF, GRID_Y, i, ...gridColor);
    }
    // The world axes are drawn through the origin for reference.
    pushSegment(-AXIS_HALF, 0, 0, AXIS_HALF, 0, 0, 0.92, 0.26, 0.22); // x
    pushSegment(0, -AXIS_HALF, 0, 0, AXIS_HALF, 0, 0.30, 0.86, 0.36); // y
    pushSegment(0, 0, -AXIS_HALF, 0, 0, AXIS_HALF, 0.34, 0.56, 0.96); // z
    return new Float32Array(verts);
  }

  // Shader assembly splices the page code into the shared prelude.

  function buildPrelude(props) {
    const members = props.map((p) => `uniform float u_${p.id};`).join('\n');
    return `
precision mediump float;

uniform float u_time;
${members}
uniform mat4 u_viewProj;
uniform vec3 u_eye;

varying vec3 vWorldPos;
varying vec3 vNormalWS;
varying vec2 vUV;
`;
  }

  function assembleVertexShader(props, pageCode) {
    return `${buildPrelude(props)}
${pageCode}

attribute vec3 a_position;
attribute vec3 a_normal;
attribute vec2 a_uv;

void main() {
  gl_Position = vertexMain(a_position, a_normal, a_uv);
}
`;
  }

  function assembleFragmentShader(props, pageCode) {
    return `${buildPrelude(props)}
${pageCode}

void main() {
  gl_FragColor = fragmentMain(vWorldPos, vNormalWS, vUV);
}
`;
  }

  const LINE_VERT = `
precision mediump float;

attribute vec3 a_position;
attribute vec3 a_color;

uniform mat4 u_model;
uniform mat4 u_viewProj;

varying vec3 vColor;

void main() {
  vColor = a_color;
  gl_Position = u_viewProj * u_model * vec4(a_position, 1.0);
}
`;

  const LINE_FRAG = `
precision mediump float;

varying vec3 vColor;

void main() {
  gl_FragColor = vec4(vColor, 1.0);
}
`;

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

  // Main entry point; page configs call this with their own shaders.

  function createWebGLDemo(config) {
    if (!config || !Array.isArray(config.properties) || !config.shaders || !config.shaders.vertex || !config.shaders.fragment) {
      console.error('[webgl-demo] config must include properties + shaders { vertex, fragment }');
      return;
    }
    const root = typeof config.root === 'string' ? document.querySelector(config.root) : config.root;
    if (!root) {
      console.error('[webgl-demo] root element not found:', config.root);
      return;
    }

    const props = config.properties;
    for (const p of props) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(p.id)) {
        console.error('[webgl-demo] property id must be a valid GLSL identifier:', p.id);
        return;
      }
      if (p.type === 'select' && !Array.isArray(p.options)) {
        console.error('[webgl-demo] select property needs options[]:', p.id);
        return;
      }
      if (p.type === 'slider' && (p.min === undefined || p.max === undefined)) {
        console.error('[webgl-demo] slider property needs min/max:', p.id);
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

    const scene = Object.assign({ grid: true, axes: true }, config.scene || {});
    const animate = config.animate || null;
    const title = config.title || 'Interactive demo';
    const subtitle = config.subtitle || '';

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
    const hint = el('div', 'wgl-hint', 'Drag to orbit · scroll to zoom');
    const status = el('div', 'wgl-status wgl-status--viewport', 'Initializing WebGL…');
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
    const ui = {};   // id -> { input, output }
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
    const camera = { yaw: 0.65, pitch: 0.72, distance: 5.2 };
    const defaultCamera = Object.assign({}, camera);
    let aspect = 1;
    let viewProj = new Array(16);
    let eye = { x: 0, y: 0, z: 0 };

    function updateCamera() {
      const cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
      eye = {
        x: camera.distance * cp * Math.sin(camera.yaw),
        y: camera.distance * sp,
        z: camera.distance * cp * Math.cos(camera.yaw),
      };
      const view = lookAt(eye, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
      viewProj = matMul(perspective((45 * Math.PI) / 180, aspect, 0.1, 100), view);
    }

    // WebGL state: device, buffers and programs for the canvas view.
    let gl = null;
    let program = null;
    let lineProgram = null;
    let vertexBuffer = null;
    let indexBuffer = null;
    let sceneBuffer = null;
    let indexCount = 0;
    let sceneCount = 0;
    let indexType = 0;
    let locs = {};
    let lineLocs = {};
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
      dragging = true;
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add('wgl-dragging');
      lastPointer = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastPointer.x;
      const dy = e.clientY - lastPointer.y;
      lastPointer = { x: e.clientX, y: e.clientY };
      camera.yaw += dx * 0.008;
      camera.pitch = clamp(camera.pitch + dy * 0.006, 0.08, 1.45);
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
      camera.distance = clamp(camera.distance * (1 + e.deltaY * 0.001), 3.5, 18);
    }, { passive: false });

    function resetCamera() {
      camera.yaw = defaultCamera.yaw;
      camera.pitch = defaultCamera.pitch;
      camera.distance = defaultCamera.distance;
      updateCamera();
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
      gl = canvas.getContext('webgl', { antialias: true, alpha: false });
      if (!gl) throw new Error('getContext("webgl") returned null');

      const vertexShader = assembleVertexShader(props, config.shaders.vertex);
      const fragmentShader = assembleFragmentShader(props, config.shaders.fragment);
      program = linkProgram(gl, vertexShader, fragmentShader, '[webgl-demo] shader');
      lineProgram = linkProgram(gl, LINE_VERT, LINE_FRAG, '[webgl-demo] line shader');

      // Uniform locations are cached once instead of looked up per frame.
      locs = {
        time: gl.getUniformLocation(program, 'u_time'),
        viewProj: gl.getUniformLocation(program, 'u_viewProj'),
        eye: gl.getUniformLocation(program, 'u_eye'),
      };
      for (const p of props) {
        locs['u_' + p.id] = gl.getUniformLocation(program, 'u_' + p.id);
      }
      lineLocs = {
        model: gl.getUniformLocation(lineProgram, 'u_model'),
        viewProj: gl.getUniformLocation(lineProgram, 'u_viewProj'),
      };

      // Geometry buffers hold the vertex data for the subdivided plane.
      const geo = buildGeometry(config.geometry || 'cube', config.geometryOptions || {});
      indexCount = geo.indices.length;
      indexType = geo.indexType === 'u32' ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      vertexBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, geo.verts, gl.STATIC_DRAW);
      indexBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.indices, gl.STATIC_DRAW);

      // Scene furniture: grid lines and axes that frame the object.
      let sceneGeometry = null;
      if (scene.grid || scene.axes) {
        sceneGeometry = buildSceneGeometry();
        sceneCount = sceneGeometry.length / 6;
        sceneBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, sceneBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, sceneGeometry, gl.STATIC_DRAW);
      }

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.CULL_FACE);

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
      console.error('[webgl-demo]', err);
      setStatus('Error: ' + (err && err.message ? err.message : String(err)), 'error');
      renderFallback(root, 'Interactive demo failed to start', 'Error: ' + (err && err.message ? err.message : String(err)));
      return;
    }

    // The frame loop advances time and repaints while the demo runs.

    function resize() {
      const rect = viewport.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      aspect = rect.width / rect.height;
      updateCamera();
    }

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
      updateCamera();
      render();
      if (!firstFrameLogged) {
        firstFrameLogged = true;
        setStatus(paused ? 'Paused' : 'Rendering ✓', paused ? 'paused' : 'ok');
      }
      rafId = requestAnimationFrame(frame);
    }

    function render() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0.05, 0.08, 0.13, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // The cube geometry provides six faces, each with its own normals.
      gl.useProgram(program);
      gl.uniform1f(locs.time, time);
      for (const p of props) {
        let v = values[p.id];
        if (p.type === 'checkbox') v = v ? 1 : 0;
        gl.uniform1f(locs['u_' + p.id], v);
      }
      gl.uniformMatrix4fv(locs.viewProj, false, viewProj);
      gl.uniform3f(locs.eye, eye.x, eye.y, eye.z);

      gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.drawElements(gl.TRIANGLES, indexCount, indexType, 0);

      // The grid lines and axes are drawn behind the cube.
      if (sceneBuffer && sceneCount > 0) {
        gl.useProgram(lineProgram);
        gl.uniformMatrix4fv(lineLocs.model, false, identity());
        gl.uniformMatrix4fv(lineLocs.viewProj, false, viewProj);
        gl.bindBuffer(gl.ARRAY_BUFFER, sceneBuffer);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
        gl.drawArrays(gl.LINES, 0, sceneCount);
      }

    }

    function linkProgram(gl, vertSrc, fragSrc, label) {
      function compile(type, src) {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          const log = gl.getShaderInfoLog(sh) || 'unknown error';
          gl.deleteShader(sh);
          throw new Error(label + ': ' + log);
        }
        return sh;
      }
      const vs = compile(gl.VERTEX_SHADER, vertSrc);
      const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(prog) || 'unknown error';
        throw new Error(label + ': ' + log);
      }
      return prog;
    }
  }

  window.createWebGLDemo = createWebGLDemo;
})();
