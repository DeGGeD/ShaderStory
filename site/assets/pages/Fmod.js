/* ============================================================================
   Fmod.js - page-specific config for the interactive demo.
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
  title: 'Fmod',
  subtitle: 'Remainder of a scrolling axis. Drag the scale, the speed, the modulus and the width.',

  view: 'flat',

  properties: [
    { id: 'scale', label: 'Scale', type: 'slider', min: 1.0, max: 16.0, step: 0.5, default: 5.0 },
    { id: 'speed', label: 'Speed', type: 'slider', min: -4.0, max: 0.0, step: 0.1, default: -0.5 },
    { id: 'modulus', label: 'Modulus', type: 'slider', min: 0.25, max: 2.0, step: 0.05, default: 1.0 },
    { id: 'width', label: 'Width', type: 'slider', min: 0.0, max: 0.9, step: 0.05, default: 0.2 },
    { id: 'useFmod', label: 'Use Fmod', type: 'checkbox', default: true },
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
        // The axis scrolls backwards (negative speed) so the remainder goes
        // negative - that is where fmod and fract part ways. The scroll phase
        // is wrapped by one stripe period, so the pattern scrolls forever
        // without a visible jump. The phase offset keeps the difference
        // visible right away.
        let phase = uniforms.time * uniforms.speed;
        let wrapped = fract(phase / uniforms.modulus) * uniforms.modulus;
        let x = uv.x * uniforms.scale - 1.5 + wrapped;
        var f = fract(x / uniforms.modulus);
        if (uniforms.useFmod > 0.5) {
          // fmod(x, m) = x - m * trunc(x / m): keeps the sign of the numerator.
          f = (x - uniforms.modulus * trunc(x / uniforms.modulus)) / uniforms.modulus;
        }
        // Crisp stripes: bright where the remainder clears the width threshold.
        let v = step(uniforms.width, f);
        return vec4<f32>(mix(dark, accent, v), 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
