/* ============================================================================
   ClampSaturate.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Func_ClampSaturate.shader from the chapter:
     dist = distance(uv, 0.5)
     glow_raw = 1 - smoothstep(radius, radius + falloff, dist)
     clamp(glow_raw, min, max) or saturate(glow_raw), then * tint
   Panel keeps the teaching knobs only (radius, clamp toggle and bounds);
   _Tint (white) and _Glow_Falloff (0.3) are frozen as constants to keep the
   panel compact. The math mirrors the URP shader exactly.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Clamp & Saturate',
  subtitle: 'A radial glow, clamped to a range or saturated to 0-1. Same math as the URP shader.',

  view: 'flat',

  properties: [
    { id: 'glowRadius', label: 'Glow Radius', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 0.3 },
    { id: 'useClamp', label: 'Use Clamp', type: 'checkbox', default: false },
    { id: 'clampMin', label: 'Clamp Min', type: 'slider', min: -1.0, max: 2.0, step: 0.01, default: 0.1 },
    { id: 'clampMax', label: 'Clamp Max', type: 'slider', min: -1.0, max: 2.0, step: 0.01, default: 0.9 },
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
      const tint = vec3<f32>(1.0);
      const glowFalloff = 0.3;

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        let center = vec2<f32>(0.5, 0.5);
        let dist = distance(uv, center);

        var glowRaw = 1.0 - smoothstep(uniforms.glowRadius, uniforms.glowRadius + glowFalloff, dist);

        // HLSL clamp(v, a, b) is min(max(v, a), b), which also defines the
        // swapped-bounds case; WGSL clamp() leaves that undefined.
        var glowClamped: f32;
        if (uniforms.useClamp > 0.5) {
          glowClamped = min(max(glowRaw, uniforms.clampMin), uniforms.clampMax);
        } else {
          glowClamped = clamp(glowRaw, 0.0, 1.0);
        }

        return vec4<f32>(glowClamped * tint, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
