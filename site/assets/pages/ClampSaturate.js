/* ============================================================================
   ClampSaturate.js - page-specific config for the interactive demo.
   Backend (shared, common): ../webgpu-demo.js

   This file is the ONLY page-specific part of the demo:
     - the shader representation (WGSL, via the shared contract)
     - the property definitions (drives the panel + uniform buffer)

   Shaders use the contract provided by the backend:
     - `uniforms.<id>` for each property, plus `uniforms.time` (seconds)
     - `camera.viewProj` (mat4x4<f32>) and `camera.eye` (vec3<f32>)
     - `VertexOut` struct (backend-defined) - do NOT redefine it
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Clamp & Saturate',
  subtitle: 'Clamp a value to a range, or saturate it to 0-1. Toggle between them.',

  view: 'flat',

  properties: [
    { id: 'minVal', label: 'Clamp Min', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 0.2 },
    { id: 'maxVal', label: 'Clamp Max', type: 'slider', min: 0.0, max: 2.0, step: 0.01, default: 0.9 },
    { id: 'useSaturate', label: 'Use Saturate', type: 'checkbox', default: false },
  ],

  shaders: {

    /* Flat pass-through: the plane is never displaced, the interesting work
       happens in the fragment stage. */
    vertex: `
      fn vertexMain(position: vec3<f32>, normal: vec3<f32>, uv: vec2<f32>) -> VertexOut {
        var out: VertexOut;
        out.worldPos = position;
        out.normalWS = normal;
        out.uv = uv;
        out.position = camera.viewProj * vec4<f32>(position, 1.0);
        return out;
      }
    `,

    fragment: `

      const dark = vec3<f32>(0.051, 0.075, 0.125);
      const accent = vec3<f32>(0.247, 0.839, 0.451);


      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        let x = uv.x * 1.5 - 0.25;
        var v = clamp(x, uniforms.minVal, uniforms.maxVal);
        if (uniforms.useSaturate > 0.5) {
          v = clamp(x, 0.0, 1.0);
        }
        return vec4<f32>(mix(dark, accent, clamp(v, 0.0, 1.0)), 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
