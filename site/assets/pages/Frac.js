/* ============================================================================
   Frac.js - page-specific config for the interactive demo.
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
  title: 'Frac',
  subtitle: 'Fractional part of a repeating axis. Drag the tiling and the speed.',

  view: 'flat',

  properties: [
    { id: 'tiling', label: 'Tiling', type: 'slider', min: 1.0, max: 16.0, step: 0.5, default: 4.0 },
    { id: 'speed', label: 'Speed', type: 'slider', min: 0.0, max: 3.0, step: 0.1, default: 0.6 },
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
        let t = fract(uv.x * uniforms.tiling + uniforms.time * uniforms.speed);
        return vec4<f32>(mix(dark, accent, t), 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
