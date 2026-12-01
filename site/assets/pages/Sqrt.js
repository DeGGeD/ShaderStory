/* ============================================================================
   Sqrt.js - page-specific config for the interactive demo.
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
  title: 'Sqrt',
  subtitle: 'Square-root and reciprocal square-root curves. Toggle and drag the scale.',

  view: 'flat',

  properties: [
    { id: 'scale', label: 'Scale', type: 'slider', min: 0.5, max: 4.0, step: 0.1, default: 1.0 },
    { id: 'useRsqrt', label: 'Use Rsqrt', type: 'checkbox', default: false },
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
        var v = sqrt(clamp(uv.x * uniforms.scale, 0.0, 1.0));
        if (uniforms.useRsqrt > 0.5) {
          // 1 / sqrt(x) spikes early then falls: bright at the left, fading right.
          v = 1.0 / sqrt(uv.x * uniforms.scale + 0.05) / (1.0 / sqrt(0.05));
        }
        return vec4<f32>(mix(dark, accent, clamp(v, 0.0, 1.0)), 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
