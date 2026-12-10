/* ============================================================================
   webgpu-demo.js - shared WebGPU interactive demo backend (Shader Story)
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   ============================================================================
   This file is the *common* half of every interactive demo page. It knows
   nothing about any particular pattern, shader or chapter - it only knows
   how to:

     - own a <canvas> + the WebGPU pipeline (bind groups, uniforms, camera)
     - generate a subdivided plane mesh (position / normal / uv)
     - render it every frame, with an orbit camera (drag = orbit, scroll = zoom)
     - expose a property panel driven by the `properties` config
     - degrade gracefully when WebGPU is unavailable

   The page-specific half is a small config object:
     site/assets/pages/<Name>.js  (shader representation + property list)

   CONTRACT (both sides must agree):
   ------------------------------------------------------------------------
   createWebGPUDemo(config)

   config = {
     root: '#selector' | HTMLElement,   // where the demo card is mounted
     view: 'orbit' | 'flat',            // 'orbit' (default): 3D, drag to orbit. 'flat': 2D top-down, no orbit (scroll to zoom)
     properties: [                      // drives panel + uniform buffer
       { id: 'amplitude',               // valid WGSL identifier
         label: 'Amplitude',
         type: 'slider' | 'checkbox' | 'color' | 'select',
         min: 0, max: 1, step: 0.01,   // slider only
         options: ['Red', 'Green'],    // select only: labels, numeric value = index
         default: 0.2 },               // slider/number, checkbox/bool, color '#rrggbb', select/option value
     ],
     // A 'select' property stores the selected option's numeric value (its index,
     // or the explicit value of an {label, value} entry) in one f32 uniform slot.
     // A 'color' property occupies three f32 uniform slots and is exposed in
     // WGSL as uniforms.<id>R / <id>G / <id>B (each 0..1).
     shaders: {
       // WGSL for the vertex stage. Must define:
       //   fn vertexMain(position: vec3<f32>, normal: vec3<f32>, uv: vec2<f32>) -> VertexOut
       // It has access to: `uniforms.<id>` (one f32 per property, plus
       // `uniforms.time`), `camera.viewProj` (mat4x4<f32>) and `camera.eye`
       // (vec3<f32>). The backend prepends the `VertexOut` struct and the
       // entry point; do NOT redefine them.
       vertex: `...`,
       // WGSL for the fragment stage. Must define:
       //   fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32>
       fragment: `...`,
     },
     geometry: { width: 4, depth: 4, segments: 96 },  // optional
     autoPauseOnReducedMotion: true,                  // optional (default true)

     // Optional procedurally generated textures for fragment-stage sampling:
     textures: [
       { id: 'mainTex',                 // valid WGSL identifier
         size: 256,                      // square texture edge in texels (default 256)
         wrap: 'repeat' | 'clamp',        // default 'repeat'
         filter: 'linear' | 'nearest',   // within a level, default 'linear'
         mipmapFilter: 'linear' | 'nearest', // between levels, default 'linear'
         mipmaps: true,                  // build a box-downsampled chain from level 0
         generate(u, v) { return [r, g, b, a]; }, // u,v in [0,1), returns floats 0..1
       },
     ],
     // Each texture entry gets its own texture + sampler binding, exposed in
     // the fragment shader as texture_<id> / sampler_<id>. The sampler
     // address mode and filter come from wrap / filter above.

   The backend assembles both shader stages as
     <prelude: Uniforms/Camera/VertexOut structs + bindings> + page code + entry point
   so page shaders stay readable and never touch pipeline plumbing.
   ============================================================================ */
(function () {
  'use strict';

  // The small math helpers below use column-major matrices to match WGSL.

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function roundUp(v, to) { return Math.ceil(v / to) * to; }

  function perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2);
    const nf = 1 / (near - far);
    // column-major (matches WGSL mat4x4<f32>). WebGPU/Vulkan clip space:
    // NDC z runs [0, 1] (near = 0, far = 1); clip.w = -z_view (standard
    // perspective projection - without it the plane never shrinks with distance).
    return [
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, far * nf, -1,
      0, 0, near * far * nf, 0,
    ];
  }

  function lookAt(eye, target, up) {
    // lookAt builds its basis from the eye direction: z = normalize(eye - target).
    let z = norm(sub(eye, target));
    let x = norm(cross(up, z));
    let y = cross(z, x);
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

  // Mesh generation: a subdivided plane carrying position, normal and uv.

  function createPlaneGeometry(width, depth, segments) {
    const segs = Math.max(8, segments | 0);
    const verts = [];
    const indices = [];
    for (let iy = 0; iy <= segs; iy++) {
      for (let ix = 0; ix <= segs; ix++) {
        const x = -width / 2 + (ix / segs) * width;
        // uv.y runs toward screen-up in the flat top-down view, so graph-like
        // patterns read with the same orientation as a front-facing Unity quad.
        const z = depth / 2 - (iy / segs) * depth;
        // Each vertex stores position (xyz), normal (xyz) and uv (xy).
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
    return { verts: new Float32Array(verts), indices: new Uint32Array(indices) };
  }

  // Wireframe indices: every triangle becomes its three edges as line segments.

  // Turns the triangle soup into line segments (a triangle becomes its three
  // edges) so the same displaced mesh can be drawn as a line-list overlay.
  function createWireframeIndices(indices) {
    const out = [];
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], b = indices[i + 1], c = indices[i + 2];
      out.push(a, b, b, c, c, a);
    }
    return new Uint32Array(out);
  }

  // The WGSL prelude is the shared contract between backend and page configs.

  function buildPrelude(props, withVertexOut) {
    const members = props.map((p) => `  ${p.id}: f32,`).join('\n');
    const vertexOut = withVertexOut ? `
struct VertexOut {
  @builtin(position) position: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) normalWS: vec3<f32>,
  @location(2) uv: vec2<f32>,
};
` : '';
    return `
struct Uniforms {
  time: f32,
${members}
};
@group(0) @binding(0) var<uniform> uniforms: Uniforms;

struct Camera {
  viewProj: mat4x4<f32>,
  eye: vec3<f32>,
};
@group(1) @binding(0) var<uniform> camera: Camera;
${vertexOut}`;
  }

  function assembleVertexShader(props, pageCode) {
    return `${buildPrelude(props, true)}
${pageCode}

@vertex
fn main(
  @location(0) position: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) uv: vec2<f32>
) -> VertexOut {
  return vertexMain(position, normal, uv);
}
`;
  }

  function textureDeclarations(textures) {
    if (!textures || !textures.length) return '';
    const texLines = textures.map((t) => `@group(2) @binding(${textures.indexOf(t)}) var tex_${t.id}: texture_2d<f32>;`);
    const sampLines = textures.map((t, i) => `@group(3) @binding(${i}) var samp_${t.id}: sampler;`);
    return `${texLines.join('\n')}\n${sampLines.join('\n')}\n`;
  }

  function assembleFragmentShader(props, pageCode, textures) {
    return `${buildPrelude(props, false)}
${textureDeclarations(textures || [])}
${pageCode}

@fragment
fn main(
  @location(0) worldPos: vec3<f32>,
  @location(1) normalWS: vec3<f32>,
  @location(2) uv: vec2<f32>
) -> @location(0) vec4<f32> {
  return fragmentMain(worldPos, normalWS, uv);
}
`;
  }

  // Panel and shell UI: the DOM half every demo card shares.

  const STYLES = `
.wgpu-demo {--wgpu-accent:#3fd673;--wgpu-accent-deep:#0a6b47;--wgpu-ink:#101823;--wgpu-ink-rgb:16,24,35;--wgpu-paper:#f6f8fa;--wgpu-code:#0d1320;--wgpu-radius:14px;--wgpu-shadow:0 6px 20px rgba(0,0,0,.35),0 18px 48px rgba(0,0,0,.45);box-sizing:border-box;margin:1.4rem 0 1.8rem;border:1px solid rgba(var(--wgpu-ink-rgb),.16);border-radius:var(--wgpu-radius);overflow:hidden;background:var(--wgpu-code);box-shadow:var(--wgpu-shadow);color:var(--wgpu-ink)}
.wgpu-demo *,.wgpu-demo *::before,.wgpu-demo *::after {box-sizing:border-box}
.wgpu-demo .wgpu-shell {display:grid;grid-template-columns:minmax(0,1fr) 272px;align-items:stretch}
.wgpu-demo .wgpu-viewport {position:relative;min-height:340px;background:radial-gradient(120% 90% at 50% 18%,#1a2940 0%,#0d1320 62%,#090e1a 100%)}
.wgpu-demo .wgpu-viewport canvas {position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}
.wgpu-demo .wgpu-viewport canvas.wgpu-dragging {cursor:grabbing}
.wgpu-demo .wgpu-hint {position:absolute;left:12px;bottom:10px;font-size:.7rem;letter-spacing:.02em;color:rgba(228,236,245,.55);pointer-events:none;user-select:none}
.wgpu-demo .wgpu-panel {background:var(--wgpu-paper);border-left:1px solid rgba(var(--wgpu-ink-rgb),.12);padding:.8rem .75rem .85rem;display:flex;flex-direction:column;gap:.55rem;overflow-y:auto;scrollbar-width:thin}
.wgpu-demo .wgpu-panel-head h3 {margin:0;font-size:.76rem;letter-spacing:.08em;text-transform:uppercase;color:var(--wgpu-accent-deep);font-weight:700}
.wgpu-demo .wgpu-panel-head p {margin:.25rem 0 0;font-size:.7rem;line-height:1.45;color:rgba(var(--wgpu-ink-rgb),.78)}
.wgpu-demo .wgpu-badge {display:inline-flex;align-items:center;gap:.35rem;font-size:.62rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--wgpu-accent-deep);margin-bottom:.3rem}
.wgpu-demo .wgpu-badge::before {content:"";width:.42rem;height:.42rem;border-radius:50%;background:var(--wgpu-accent);box-shadow:0 0 0 3px rgba(63,214,115,.22);animation:wgpu-pulse 1.6s ease-in-out infinite}
@keyframes wgpu-pulse{0%,100%{box-shadow:0 0 0 3px rgba(63,214,115,.22)}50%{box-shadow:0 0 0 5px rgba(63,214,115,.1)}}
.wgpu-demo .wgpu-props {display:flex;flex-direction:column;gap:.5rem}
.wgpu-demo .wgpu-prop {display:flex;flex-direction:column;gap:.22rem;cursor:pointer}
.wgpu-demo .wgpu-prop-label {display:flex;justify-content:space-between;align-items:baseline;font-size:.74rem;font-weight:600;color:var(--wgpu-ink);gap:.4rem}
.wgpu-demo .wgpu-prop-value {font-variant-numeric:tabular-nums;font-weight:700;color:var(--wgpu-accent-deep);font-size:.7rem}
.wgpu-demo .wgpu-prop input[type="range"] {-webkit-appearance:none;appearance:none;width:100%;height:3.5px;border-radius:999px;background:rgba(var(--wgpu-ink-rgb),.22);outline:none;cursor:pointer}
.wgpu-demo .wgpu-prop input[type="range"]::-webkit-slider-thumb {-webkit-appearance:none;appearance:none;width:14px;height:14px;border-radius:50%;background:var(--wgpu-accent);border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);cursor:grab}
.wgpu-demo .wgpu-prop input[type="range"]::-moz-range-thumb {width:12px;height:12px;border-radius:50%;background:var(--wgpu-accent);border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);cursor:grab}
.wgpu-demo .wgpu-prop input[type="range"]:focus-visible {outline:2px solid var(--wgpu-accent-deep);outline-offset:4px}
.wgpu-demo .wgpu-prop.wgpu-checkbox {flex-direction:row;align-items:center;gap:.45rem;user-select:none;cursor:pointer}
.wgpu-demo .wgpu-prop input[type="checkbox"] {position:absolute;opacity:0;width:0;height:0}
.wgpu-demo .wgpu-checkbox-box {width:.95rem;height:.95rem;flex:0 0 auto;border-radius:.28rem;border:1.5px solid rgba(var(--wgpu-ink-rgb),.45);background:#fff;display:inline-flex;align-items:center;justify-content:center;transition:background .15s ease,border-color .15s ease}
.wgpu-demo .wgpu-prop input[type="checkbox"]:checked + .wgpu-checkbox-box {background:var(--wgpu-accent);border-color:var(--wgpu-accent)}
.wgpu-demo .wgpu-prop input[type="checkbox"]:checked + .wgpu-checkbox-box::after {content:"";width:.4rem;height:.4rem;background:#fff;border-radius:.1rem}
.wgpu-demo .wgpu-prop input[type="checkbox"]:focus-visible + .wgpu-checkbox-box {outline:2px solid var(--wgpu-accent-deep);outline-offset:3px}
.wgpu-demo .wgpu-checkbox-text {font-size:.76rem;font-weight:600;color:var(--wgpu-ink);letter-spacing:.01em}
.wgpu-demo .wgpu-prop select.wgpu-prop-select {appearance:none;-webkit-appearance:none;width:100%;font-family:inherit;font-size:.74rem;font-weight:600;color:var(--wgpu-ink);background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='5' viewBox='0 0 8 5'%3E%3Cpath d='M0 0l4 5 4-5z' fill='%230a6b47'/%3E%3C/svg%3E") no-repeat right .55rem center/8px 5px;border:1px solid rgba(var(--wgpu-ink-rgb),.28);border-radius:.45rem;padding:.3rem 1.5rem .3rem .55rem;cursor:pointer}
.wgpu-demo .wgpu-prop select.wgpu-prop-select:focus-visible {outline:2px solid var(--wgpu-accent-deep);outline-offset:2px}
.wgpu-demo .wgpu-prop input[type="color"] {-webkit-appearance:none;appearance:none;width:100%;height:1.45rem;padding:0;border:1px solid rgba(var(--wgpu-ink-rgb),.28);border-radius:.45rem;background:#fff;cursor:pointer}
.wgpu-demo .wgpu-prop input[type="color"]::-webkit-color-swatch-wrapper {padding:2px}
.wgpu-demo .wgpu-prop input[type="color"]::-webkit-color-swatch {border:none;border-radius:.3rem}
.wgpu-demo .wgpu-prop input[type="color"]::-moz-color-swatch {border:none;border-radius:.3rem}
.wgpu-demo .wgpu-prop input[type="color"]:focus-visible {outline:2px solid var(--wgpu-accent-deep);outline-offset:2px}
.wgpu-demo .wgpu-actions {display:flex;gap:.4rem;flex-wrap:wrap;border-top:1px solid rgba(var(--wgpu-ink-rgb),.14);padding-top:.6rem;margin-top:auto}
.wgpu-demo .wgpu-btn {font-family:inherit;font-size:.7rem;font-weight:600;letter-spacing:.02em;color:var(--wgpu-ink);background:#fff;border:1px solid rgba(var(--wgpu-ink-rgb),.22);border-radius:.5rem;padding:.32rem .55rem;cursor:pointer;transition:transform .15s ease,box-shadow .15s ease,border-color .15s ease}
.wgpu-demo .wgpu-btn:hover {transform:translateY(-1px);box-shadow:0 2px 8px rgba(0,0,0,.18);border-color:rgba(var(--wgpu-ink-rgb),.38)}
.wgpu-demo .wgpu-btn:active {transform:translateY(0)}
.wgpu-demo .wgpu-btn:focus-visible {outline:2px solid var(--wgpu-accent-deep);outline-offset:2px}
.wgpu-demo .wgpu-topbar {position:absolute;top:10px;left:10px;z-index:2;display:flex;align-items:center;gap:.4rem;max-width:calc(100% - 20px);pointer-events:none;flex-wrap:wrap}
.wgpu-demo .wgpu-status {position:static;max-width:100%;font-size:.68rem;line-height:1.45;color:rgba(228,236,245,.85);background:rgba(13,19,32,.55);border:1px solid rgba(255,255,255,.14);border-radius:.55rem;padding:.28rem .5rem;pointer-events:none;word-break:break-word;backdrop-filter:blur(4px)}
.wgpu-demo .wgpu-mode {pointer-events:auto;appearance:none;-webkit-appearance:none;font-family:inherit;font-size:.68rem;font-weight:600;letter-spacing:.03em;color:rgba(228,236,245,.92);background:rgba(13,19,32,.55) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='5' viewBox='0 0 8 5'%3E%3Cpath d='M0 0l4 5 4-5z' fill='%23a8b8cc'/%3E%3C/svg%3E") no-repeat right .5rem center;border:1px solid rgba(255,255,255,.14);border-radius:.55rem;padding:.28rem 1.4rem .28rem .55rem;cursor:pointer;backdrop-filter:blur(4px);transition:border-color .15s ease}
.wgpu-demo .wgpu-mode:hover {border-color:rgba(255,255,255,.32)}
.wgpu-demo .wgpu-mode:focus-visible {outline:2px solid var(--wgpu-accent);outline-offset:2px}
.wgpu-demo .wgpu-mode option {color:#101823;background:#fff}
.wgpu-demo .wgpu-status--ok {color:#9df0b8;border-color:rgba(63,214,115,.45)}
.wgpu-demo .wgpu-status--paused {color:rgba(228,236,245,.85);border-color:rgba(255,255,255,.18)}
.wgpu-demo .wgpu-status--error {color:#ffb4ab;border-color:rgba(255,120,100,.5);font-weight:600}
.wgpu-demo .wgpu-fallback {padding:2rem 1.4rem;text-align:center;font-size:.85rem;line-height:1.55;color:rgba(228,236,245,.92)}
.wgpu-demo .wgpu-fallback strong {display:block;font-size:.95rem;color:#fff;margin-bottom:.35rem}
.wgpu-demo .wgpu-fallback code {background:rgba(255,255,255,.12);border-radius:.35rem;padding:.1rem .35rem;font-size:.8em}
@media (max-width:760px){.wgpu-demo .wgpu-shell{grid-template-columns:1fr}.wgpu-demo .wgpu-panel{border-left:none;border-top:1px solid rgba(var(--wgpu-ink-rgb),.12);max-height:none}.wgpu-demo .wgpu-viewport{min-height:300px}}
@media (prefers-reduced-motion:reduce){.wgpu-demo *,.wgpu-demo *::before,.wgpu-demo *::after{transition:none!important;animation:none!important}}
`;

  function injectStyles() {
    if (document.getElementById('wgpu-demo-styles')) return;
    const style = document.createElement('style');
    style.id = 'wgpu-demo-styles';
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
    // Styles must exist before the card is built: the early-exit path below
    // (no WebGPU) reaches this before the mount path injects them, and an
    // unstyled fallback is dark ink on a near-black card.
    injectStyles();
    root.classList.add('wgpu-demo');
    root.replaceChildren();
    const fallback = el('div', 'wgpu-fallback');
    fallback.appendChild(el('strong', null, title));
    const msg = el('span', null, body);
    fallback.appendChild(msg);
    root.appendChild(fallback);
  }

  function formatValue(v, step) {
    const decimals = step < 0.01 ? 3 : step < 0.1 ? 2 : 2;
    return v.toFixed(decimals);
  }

  // Main entry point; page configs call this with their own shaders.

  function createWebGPUDemo(config) {
    if (!config || !Array.isArray(config.properties) || !config.shaders) {
      console.error('[webgpu-demo] config must include properties + shaders');
      return;
    }
    const root = typeof config.root === 'string' ? document.querySelector(config.root) : config.root;
    if (!root) {
      console.error('[webgpu-demo] root element not found:', config.root);
      return;
    }

    const props = config.properties;
    const title = config.title || 'Interactive demo';
    const subtitle = config.subtitle || '';

    // Color properties expand into three f32 uniform slots (<id>R/_G/_B) so the
    // buffer layout stays one float per slot. The panel shows a single swatch.
    const uniformProps = [];
    props.forEach((p) => {
      if (p.type === 'color') {
        uniformProps.push({ id: p.id + 'R' }, { id: p.id + 'G' }, { id: p.id + 'B' });
      } else {
        uniformProps.push(p);
      }
    });

    function hexToRgb(hex) {
      const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
      const n = m ? parseInt(m[1], 16) : 0;
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    }

    const values = {};
    props.forEach((p) => {
      if (p.type === 'checkbox') values[p.id] = p.default ? 1 : 0;
      else if (p.type === 'color') {
        const rgb = hexToRgb(p.default);
        values[p.id + 'R'] = rgb[0];
        values[p.id + 'G'] = rgb[1];
        values[p.id + 'B'] = rgb[2];
      }
      else values[p.id] = p.default !== undefined ? p.default : 0;
    });

    // A self-diagnosing status badge overlays the viewport so failures stay visible.
    let statusEl = null;
    function setStatus(text, kind) {
      if (!statusEl) return;
      statusEl.textContent = text;
      statusEl.className = 'wgpu-status wgpu-status--viewport' + (kind ? ' wgpu-status--' + kind : '');
    }
    function showStatus() {
      // The shell is already built by this point, so grab the badge now.
      statusEl = root.querySelector('.wgpu-status--viewport');
    }

    const flat = config.view === 'flat';
    const textures = Array.isArray(config.textures) ? config.textures : [];
    const geo = Object.assign({ width: 4, depth: 4, segments: 96 }, config.geometry || {});
    const reducedMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const autoPause = config.autoPauseOnReducedMotion !== false;

    // Graceful degradation: browsers without WebGPU get a readable fallback card.
    if (!('gpu' in navigator)) {
      renderFallback(
        root,
        'WebGPU is not available in this browser',
        'This browser does not expose WebGPU, so the live demo cannot run here. It works in a current desktop browser (Chrome, Edge, Firefox or Safari on macOS). The full shader code and property list are still shown below.'
      );
      return;
    }

    injectStyles();
    root.classList.add('wgpu-demo');
    root.replaceChildren();

    // The shell holds the viewport, canvas, status badge and property panel.
    const shell = el('div', 'wgpu-shell');
    const viewport = el('div', 'wgpu-viewport');
    const canvas = el('canvas');
    if (flat) canvas.style.cursor = 'default';
    const hint = el('div', 'wgpu-hint', flat ? 'Scroll to zoom' : 'Drag to orbit · scroll to zoom');
    const status = el('div', 'wgpu-status wgpu-status--viewport', 'Initializing WebGPU…');
    const modeSelect = document.createElement('select');
    modeSelect.className = 'wgpu-mode';
    modeSelect.setAttribute('aria-label', 'Display mode');
    modeSelect.innerHTML = '<option value="shaded">Shaded</option><option value="overlay">Shaded + wireframe</option><option value="wireframe">Wireframe</option>';
    if (flat) modeSelect.style.display = 'none';
    const topbar = el('div', 'wgpu-topbar');
    topbar.appendChild(status);
    topbar.appendChild(modeSelect);
    viewport.appendChild(canvas);
    viewport.appendChild(hint);
    viewport.appendChild(topbar);
    const panel = el('aside', 'wgpu-panel');

    const head = el('div', 'wgpu-panel-head');
    head.appendChild(el('div', 'wgpu-badge', 'Live'));
    head.appendChild(el('h3', null, title));
    if (subtitle) head.appendChild(el('p', null, subtitle));
    panel.appendChild(head);

    const propsWrap = el('div', 'wgpu-props');
    panel.appendChild(propsWrap);

    const actions = el('div', 'wgpu-actions');
    const pauseBtn = el('button', 'wgpu-btn', 'Pause');
    pauseBtn.type = 'button';
    const resetBtn = el('button', 'wgpu-btn', flat ? 'Reset zoom' : 'Reset view');
    resetBtn.type = 'button';
    const resetValBtn = el('button', 'wgpu-btn', 'Reset values');
    resetValBtn.type = 'button';
    actions.appendChild(pauseBtn);
    actions.appendChild(resetBtn);
    actions.appendChild(resetValBtn);
    panel.appendChild(actions);

    shell.appendChild(viewport);
    shell.appendChild(panel);
    root.appendChild(shell);
    showStatus();

    // Property controls: one row per config property, wired into the uniforms.
    const ui = {};
    for (const p of props) {
      const row = el('label', 'wgpu-prop' + (p.type === 'checkbox' ? ' wgpu-checkbox' : ''));
      if (p.type === 'checkbox') {
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = Boolean(values[p.id]);
        const box = el('span', 'wgpu-checkbox-box');
        const text = el('span', 'wgpu-checkbox-text', p.label);
        row.appendChild(input);
        row.appendChild(box);
        row.appendChild(text);
        input.addEventListener('change', () => {
          values[p.id] = input.checked ? 1 : 0;
        });
        ui[p.id] = { input };
      } else if (p.type === 'select') {
        const label = el('span', 'wgpu-prop-label');
        label.appendChild(el('span', null, p.label));
        const input = document.createElement('select');
        input.className = 'wgpu-prop-select';
        (Array.isArray(p.options) ? p.options : []).forEach((opt, i) => {
          const o = typeof opt === 'string' ? { label: opt, value: i } : opt;
          const node = el('option', null, o.label);
          node.value = String(o.value);
          input.appendChild(node);
        });
        input.value = String(values[p.id]);
        input.setAttribute('aria-label', p.label);
        input.addEventListener('change', () => {
          values[p.id] = parseFloat(input.value);
        });
        row.appendChild(label);
        row.appendChild(input);
        ui[p.id] = { input };
      } else if (p.type === 'color') {
        const label = el('span', 'wgpu-prop-label');
        label.appendChild(el('span', null, p.label));
        const input = document.createElement('input');
        input.type = 'color';
        input.value = /^#[0-9a-f]{6}$/i.test(String(p.default)) ? p.default : '#ffffff';
        input.setAttribute('aria-label', p.label);
        input.addEventListener('input', () => {
          const rgb = hexToRgb(input.value);
          values[p.id + 'R'] = rgb[0];
          values[p.id + 'G'] = rgb[1];
          values[p.id + 'B'] = rgb[2];
        });
        row.appendChild(label);
        row.appendChild(input);
        ui[p.id] = { input };
      } else {
        const label = el('span', 'wgpu-prop-label');
        label.appendChild(el('span', null, p.label));
        const output = el('output', 'wgpu-prop-value', formatValue(values[p.id], p.step));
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
          output.textContent = formatValue(v, p.step);
        });
        row.appendChild(label);
        row.appendChild(input);
        ui[p.id] = { input, output };
      }
      propsWrap.appendChild(row);
    }

    // Camera state and the framing math that keeps the object on screen.
    const camera = { yaw: flat ? 0 : 0.6, pitch: flat ? Math.PI / 2 : 0.85, distance: 7.5 };
    const defaultCamera = Object.assign({}, camera);
    let zoom = 1;
    let aspect = 1;
    let viewProj = new Array(16);
    let eye = { x: 0, y: 0, z: 0 };

    // Distance that frames the whole plane (bounding sphere) for the current
    // viewport aspect, with a small margin. Re-fit on resize so the object
    // stays framed no matter how the card sizes itself.
    function fitDistance() {
      const fov = (45 * Math.PI) / 180;
      const half = fov / 2;
      const radius = Math.hypot(geo.width, geo.depth) / 2;
      const halfH = Math.tan(half);
      const halfW = halfH * aspect;
      const minHalf = Math.min(halfH, halfW);
      return (radius / minHalf) * 1.12;
    }

    function applyDistance() {
      camera.distance = fitDistance() * zoom;
      updateCamera();
    }

    function updateCamera() {
      const cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
      eye = {
        x: camera.distance * cp * Math.sin(camera.yaw),
        y: camera.distance * sp,
        z: camera.distance * cp * Math.cos(camera.yaw),
      };
      const up = Math.cos(camera.pitch) < 0.2 ? { x: 0, y: 0, z: -1 } : { x: 0, y: 1, z: 0 };
      const view = lookAt(eye, { x: 0, y: 0, z: 0 }, up);
      viewProj = matMul(perspective((45 * Math.PI) / 180, aspect, 0.1, 100), view);
    }

    // WebGPU setup: request the adapter and device, then build the pipeline.
    let device = null;
    let uniformBuffer = null;
    let cameraBuffer = null;
    let vertexBuffer = null;
    let indexBuffer = null;
    let uniformBindGroup = null;
    let cameraBindGroup = null;
    let pipeline = null;
    let wireframePipeline = null;
    let wireframeVertexBuffer = null;
    let wireframeIndexBuffer = null;
    let wireframeIndexCount = 0;
    let depthTexture = null;
    let textureBindGroup = null;
    let samplerBindGroup = null;
    let displayMode = 'shaded';
    let indexCount = 0;
    let context = null;
    let rafId = 0;
    let running = true;
    let paused = reducedMotion && autoPause;
    let time = 0;
    let last = 0;

    const uniformCount = 1 + uniformProps.length;         // time + one f32 per uniform slot
    const uniformFloats = roundUp(uniformCount, 4);      // round to 16 bytes
    const cameraFloats = 20;                             // mat4 + vec3 + pad

    const vertexLayout = {
      arrayStride: 32,
      attributes: [
        { format: 'float32x3', offset: 0, shaderLocation: 0 },
        { format: 'float32x3', offset: 12, shaderLocation: 1 },
        { format: 'float32x2', offset: 24, shaderLocation: 2 },
      ],
    };

    function buildUniformData() {
      const data = new Float32Array(uniformFloats);
      data[0] = time;
      uniformProps.forEach((p, i) => { data[1 + i] = values[p.id]; });
      return data;
    }

    function buildCameraData() {
      const data = new Float32Array(cameraFloats);
      data.set(viewProj, 0);
      data[16] = eye.x; data[17] = eye.y; data[18] = eye.z;
      return data;
    }

    function writeUniforms() {
      device.queue.writeBuffer(uniformBuffer, 0, buildUniformData());
      device.queue.writeBuffer(cameraBuffer, 0, buildCameraData());
    }

    // Depth attachment: the shaded pass writes depth so the wireframe pass can
    // hide the back-side edges behind the surface (lines exactly on the surface
    // still pass with a less-equal compare). Recreated whenever the canvas resizes.
    function ensureDepthTexture(width, height) {
      if (depthTexture && depthTexture.width === width && depthTexture.height === height) return;
      if (depthTexture) depthTexture.destroy();
      depthTexture = device.createTexture({
        size: [width, height],
        format: 'depth24plus',
        usage: GPUTextureUsage.RENDER_ATTACHMENT,
      });
    }

    function render() {
      const texture = context.getCurrentTexture();
      const view = texture.createView();
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [{
          view,
          clearValue: { r: 0, g: 0, b: 0, a: 0 },
          loadOp: 'clear',
          storeOp: 'store',
        }],
        depthStencilAttachment: {
          view: depthTexture.createView(),
          depthClearValue: 1.0,
          depthLoadOp: 'clear',
          depthStoreOp: 'discard',
        },
      });
      if (displayMode !== 'wireframe') {
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, uniformBindGroup);
        pass.setBindGroup(1, cameraBindGroup);
        if (textureBindGroup) {
          pass.setBindGroup(2, textureBindGroup);
          pass.setBindGroup(3, samplerBindGroup);
        }
        pass.setVertexBuffer(0, vertexBuffer);
        pass.setIndexBuffer(indexBuffer, 'uint32');
        pass.drawIndexed(indexCount);
      }
      if (displayMode !== 'shaded') {
        pass.setPipeline(wireframePipeline);
        pass.setBindGroup(0, uniformBindGroup);
        pass.setBindGroup(1, cameraBindGroup);
        pass.setVertexBuffer(0, wireframeVertexBuffer);
        pass.setIndexBuffer(wireframeIndexBuffer, 'uint32');
        pass.drawIndexed(wireframeIndexCount);
      }
      pass.end();
      device.queue.submit([encoder.finish()]);
    }

    function frame(now) {
      if (!running) return;
      if (!paused && last) {
        const dt = Math.min((now - last) / 1000, 0.1);
        time += dt;
      }
      last = now;
      updateCamera();
      writeUniforms();
      render();
      if (!firstFrameLogged) {
        firstFrameLogged = true;
        setStatus(paused ? 'Paused' : 'Rendering ✓', paused ? 'paused' : 'ok');
      }
      rafId = requestAnimationFrame(frame);
    }
    let firstFrameLogged = false;

    function resize() {
      const rect = viewport.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      ensureDepthTexture(canvas.width, canvas.height);
      aspect = rect.width / rect.height;
      applyDistance();
    }

    function resetCamera() {
      camera.yaw = defaultCamera.yaw;
      camera.pitch = defaultCamera.pitch;
      zoom = 1;
      applyDistance();
    }

    function resetValues() {
      for (const p of props) {
        if (p.type === 'checkbox') values[p.id] = p.default ? 1 : 0;
        else if (p.type === 'color') {
          const rgb = hexToRgb(p.default);
          values[p.id + 'R'] = rgb[0];
          values[p.id + 'G'] = rgb[1];
          values[p.id + 'B'] = rgb[2];
        }
        else values[p.id] = p.default !== undefined ? p.default : 0;
        const u = ui[p.id];
        if (!u) continue;
        if (p.type === 'checkbox') {
          u.input.checked = Boolean(values[p.id]);
        } else if (p.type === 'color') {
          u.input.value = /^#[0-9a-f]{6}$/i.test(String(p.default)) ? p.default : '#ffffff';
        } else if (p.type === 'select') {
          u.input.value = String(values[p.id]);
        } else {
          u.input.value = String(values[p.id]);
          u.output.textContent = formatValue(values[p.id], p.step);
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

    // Events: pointer and wheel input drive the camera and zoom.
    let dragging = false;
    let lastPointer = { x: 0, y: 0 };

    canvas.addEventListener('pointerdown', (e) => {
      if (flat) return;
      dragging = true;
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add('wgpu-dragging');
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
      canvas.classList.remove('wgpu-dragging');
      try { canvas.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      zoom = clamp(zoom * (1 + e.deltaY * 0.001), 0.4, 4);
      applyDistance();
    }, { passive: false });

    modeSelect.addEventListener('change', () => { displayMode = modeSelect.value; });

    pauseBtn.addEventListener('click', togglePause);
    resetBtn.addEventListener('click', resetCamera);
    resetValBtn.addEventListener('click', resetValues);

    // Initialization: create the device, buffers and pipeline, then start rendering.
    const errors = [];
    (async () => {
      try {
        setStatus('Requesting GPU adapter…');
        const adapter = await navigator.gpu.requestAdapter();
        if (!adapter) throw new Error('requestAdapter() returned null');
        device = await adapter.requestDevice();
        device.addEventListener('uncapturederror', (event) => {
          const msg = event.error && event.error.message ? event.error.message : String(event.error);
          console.error('[webgpu-demo] uncaptured device error:', event.error);
          if (!errors.length) errors.push(msg);
          setStatus('Device error: ' + errors[0], 'error');
        });
        device.lost.then((info) => {
          setStatus('Device lost: ' + (info && info.message ? info.message : 'unknown reason'), 'error');
        });
        context = canvas.getContext('webgpu');
        if (!context) throw new Error('getContext("webgpu") returned null');
        const format = navigator.gpu.getPreferredCanvasFormat();
        context.configure({ device, format, alphaMode: 'premultiplied' });

        // Geometry buffers hold the vertex data for the subdivided plane.
        const { verts, indices } = createPlaneGeometry(geo.width, geo.depth, geo.segments);
        indexCount = indices.length;
        vertexBuffer = device.createBuffer({ size: verts.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
        device.queue.writeBuffer(vertexBuffer, 0, verts);
        indexBuffer = device.createBuffer({ size: indices.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST });
        device.queue.writeBuffer(indexBuffer, 0, indices);

        // wireframe geometry: a coarser grid of the same displaced surface,
        // drawn as triangle edges (line segments). The same vertex shader
        // displaces it, so the wave matches the shaded mesh while the lines stay readable.
        // (Skipped in flat 2D mode: no wireframe overlay.)
        if (!flat) {
          const wireSegments = Math.max(8, Math.round(geo.segments / 4));
          const wireMesh = createPlaneGeometry(geo.width, geo.depth, wireSegments);
          const wireIndices = createWireframeIndices(wireMesh.indices);
          wireframeIndexCount = wireIndices.length;
          wireframeVertexBuffer = device.createBuffer({ size: wireMesh.verts.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
          device.queue.writeBuffer(wireframeVertexBuffer, 0, wireMesh.verts);
          wireframeIndexBuffer = device.createBuffer({ size: wireIndices.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST });
          device.queue.writeBuffer(wireframeIndexBuffer, 0, wireIndices);
        }

        // The uniform buffer holds time plus one float per property.
        uniformBuffer = device.createBuffer({ size: uniformFloats * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
        cameraBuffer = device.createBuffer({ size: cameraFloats * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });

        const uniformLayout = device.createBindGroupLayout({
          entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } }],
        });
        const cameraLayout = device.createBindGroupLayout({
          entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } }],
        });

        // Bind group layouts beyond uniforms and camera come from page-declared textures.
        const extraLayouts = [];

        uniformBindGroup = device.createBindGroup({
          layout: uniformLayout,
          entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
        });
        cameraBindGroup = device.createBindGroup({
          layout: cameraLayout,
          entries: [{ binding: 0, resource: { buffer: cameraBuffer } }],
        });

        // Procedurally generated textures (optional): built on the CPU from the
        // page config's generate(u, v) callbacks, uploaded once, sampled with a
        // per-texture sampler that honours the configured wrap mode / filter.
        if (textures.length) {
          const gpuTextures = [];
          const samplers = [];
          for (const t of textures) {
            const size = Math.max(1, t.size || 256);
            // Level 0 comes from the page's generate callback, sampled at texel
            // centers. Optional higher levels are box averages of the level above.
            const levels = [];
            {
              const data = new Uint8Array(size * size * 4);
              for (let y = 0; y < size; y++) {
                for (let x = 0; x < size; x++) {
                  const rgba = t.generate((x + 0.5) / size, (y + 0.5) / size) || [0, 0, 0, 1];
                  const o = (y * size + x) * 4;
                  for (let c = 0; c < 4; c++) {
                    const v = rgba[c] === undefined ? (c === 3 ? 1 : 0) : rgba[c];
                    data[o + c] = Math.round(Math.min(1, Math.max(0, v)) * 255);
                  }
                }
              }
              levels.push({ w: size, h: size, data });
            }
            if (t.mipmaps) {
              const want = Math.floor(Math.log2(size)) + 1;
              while (levels.length < want) {
                const prev = levels[levels.length - 1];
                const w = Math.max(1, prev.w >> 1);
                const h = Math.max(1, prev.h >> 1);
                const data = new Uint8Array(w * h * 4);
                for (let y = 0; y < h; y++) {
                  for (let x = 0; x < w; x++) {
                    for (let c = 0; c < 4; c++) {
                      const a = prev.data[((y * 2) * prev.w + x * 2) * 4 + c];
                      const b = prev.data[((y * 2) * prev.w + x * 2 + 1) * 4 + c];
                      const cc = prev.data[((y * 2 + 1) * prev.w + x * 2) * 4 + c];
                      const d = prev.data[((y * 2 + 1) * prev.w + x * 2 + 1) * 4 + c];
                      data[(y * w + x) * 4 + c] = (a + b + cc + d + 2) >> 2;
                    }
                  }
                }
                levels.push({ w, h, data });
              }
            }
            const gpuTexture = device.createTexture({
              size: [size, size],
              mipLevelCount: levels.length,
              format: 'rgba8unorm',
              usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
            });
            for (let L = 0; L < levels.length; L++) {
              const lv = levels[L];
              device.queue.writeTexture({ texture: gpuTexture, mipLevel: L, origin: [0, 0, 0] },
                lv.data, { offset: 0, bytesPerRow: lv.w * 4, rowsPerImage: lv.h }, [lv.w, lv.h]);
            }
            gpuTextures.push(gpuTexture);
            const wrap = t.wrap === 'clamp' ? 'clamp-to-edge' : 'repeat';
            const filter = t.filter === 'nearest' ? 'nearest' : 'linear';
            samplers.push(device.createSampler({
              addressModeU: wrap,
              addressModeV: wrap,
              magFilter: filter,
              minFilter: filter,
              mipmapFilter: t.mipmapFilter === 'nearest' ? 'nearest' : 'linear',
            }));
          }
          const textureLayout = device.createBindGroupLayout({
            entries: textures.map((t, i) => ({
              binding: i,
              visibility: GPUShaderStage.FRAGMENT,
              texture: { sampleType: 'float', viewDimension: '2d' },
            })),
          });
          const samplerLayout = device.createBindGroupLayout({
            entries: textures.map((t, i) => ({
              binding: i,
              visibility: GPUShaderStage.FRAGMENT,
              sampler: { type: 'filtering' },
            })),
          });
          textureBindGroup = device.createBindGroup({
            layout: textureLayout,
            entries: gpuTextures.map((texture, i) => ({ binding: i, resource: texture.createView() })),
          });
          samplerBindGroup = device.createBindGroup({
            layout: samplerLayout,
            entries: samplers.map((sampler, i) => ({ binding: i, resource: sampler })),
          });
          extraLayouts.push(textureLayout, samplerLayout);
        }

        // The shaded pipeline layout must be created after the texture block so
        // the texture + sampler group layouts are actually present in it.
        const pipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [uniformLayout, cameraLayout, ...extraLayouts] });

        // Shader modules: the page code is spliced into the prelude here.
        const vertexShader = assembleVertexShader(uniformProps, config.shaders.vertex);
        const fragmentShader = assembleFragmentShader(uniformProps, config.shaders.fragment, textures);
        const vertexModule = device.createShaderModule({ code: vertexShader });
        const fragmentModule = device.createShaderModule({ code: fragmentShader });

        pipeline = device.createRenderPipeline({
          layout: pipelineLayout,
          vertex: {
            module: vertexModule,
            entryPoint: 'main',
            buffers: [vertexLayout],
          },
          fragment: {
            module: fragmentModule,
            entryPoint: 'main',
            targets: [{ format }],
          },
          primitive: {
            topology: 'triangle-list',
            frontFace: 'ccw',
            cullMode: 'none',
            side: 'double',
          },
          depthStencil: {
            format: 'depth24plus',
            depthCompare: 'less',
            depthWriteEnabled: true,
          },
        });

        // Wireframe pipeline: the same vertex shader (so the displacement matches
        // the shaded pass exactly), a simple uniform-color fragment, and the
        // line-list topology. It never writes depth and only draws lines that are
        // not behind the shaded surface (less-equal compare, lines on the surface
        // are drawn). (Skipped in flat 2D mode.)
        if (!flat) {
          const wireframeFragmentShader = `
@fragment
fn main() -> @location(0) vec4<f32> {
  return vec4<f32>(0.35, 1.0, 0.55, 0.95);
}
`;
          const wireframeFragmentModule = device.createShaderModule({ code: wireframeFragmentShader });
          const wireframePipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [uniformLayout, cameraLayout] });
          wireframePipeline = device.createRenderPipeline({
            layout: wireframePipelineLayout,
            vertex: {
              module: vertexModule,
              entryPoint: 'main',
              buffers: [vertexLayout],
            },
            fragment: {
              module: wireframeFragmentModule,
              entryPoint: 'main',
              targets: [{ format }],
            },
            primitive: {
              topology: 'line-list',
              cullMode: 'none',
            },
            depthStencil: {
              format: 'depth24plus',
              depthCompare: 'less-equal',
              depthWriteEnabled: false,
            },
          });
        }

        setStatus(paused ? 'Paused' : 'Rendering…', paused ? 'paused' : 'ok');

        // Resize handling keeps the canvas backing store in sync with the layout.
        const observer = new ResizeObserver(resize);
        observer.observe(viewport);
        resize();
        pauseBtn.textContent = paused ? 'Play' : 'Pause';
        pauseBtn.setAttribute('aria-pressed', String(paused));
        last = 0;
        rafId = requestAnimationFrame(frame);
      } catch (err) {
        console.error('[webgpu-demo]', err);
        setStatus('Error: ' + (err && err.message ? err.message : String(err)), 'error');
        renderFallback(root, 'Interactive demo failed to start', 'Error: ' + (err && err.message ? err.message : String(err)));
      }
    })();

    // Stop the frame loop on pagehide so soft navigations do not leak it.
    window.addEventListener('pagehide', () => {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
    });
  }

  window.createWebGPUDemo = createWebGPUDemo;
})();
