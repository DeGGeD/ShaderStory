/* ============================================================================
   Ripplewaves.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Patterns_RippleWaves.shader:
     wave = sin(distance(uv - 0.5, 0) * Frequency)
     mask = smoothstep(1.0 - Thickness, 1.0, abs(wave))
     col = lerp(Tint_01, Tint_02, 1.0 - mask)
   The URP tints (white / black) are frozen as constants to keep the panel
   at the two math knobs: Frequency and Thickness.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Ripple Waves',
  subtitle: 'sin(distance * frequency) makes concentric rings, thickened by smoothstep. Same math as the URP shader.',

  view: 'flat',

  properties: [
    { id: 'frequency', label: 'Frequency', type: 'slider', min: 1.0, max: 60.0, step: 1.0, default: 20.0 },
    { id: 'thickness', label: 'Thickness', type: 'slider', min: 0.01, max: 1.0, step: 0.01, default: 0.1 },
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
      // The tint constants are frozen here; URP exposes them as properties.
      const tintA = vec3<f32>(1.0);
      const tintB = vec3<f32>(0.0);

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        let centered = uv - vec2<f32>(0.5);
        let dist = length(centered);

        let wave = sin(dist * uniforms.frequency);

        // Hand-written smoothstep so Thickness near 1 (edge0 approaching
        // edge1) still reads sanely instead of dividing by zero.
        let e0 = 1.0 - uniforms.thickness;
        let t = clamp((abs(wave) - e0) / max(1.0 - e0, 1e-4), 0.0, 1.0);
        let maskWave = t * t * (3.0 - 2.0 * t);

        let col = mix(tintA, tintB, vec3<f32>(1.0 - maskWave));
        return vec4<f32>(col, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
