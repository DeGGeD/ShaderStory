/* ============================================================================
   Normalize.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Func_Normalize.shader from the chapter:
     shape = saturate(1 - distance(remap(uv, 0..1 -> -1..1), 0))
     col = lerp(Tint_01, Tint_02, shape), optional normalize(col)
   Panel keeps the one teaching knob (the toggle); _Tint_01/_Tint_02 are
   frozen as constants to keep the panel compact. The math mirrors the URP
   shader exactly.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Normalize',
  subtitle: 'A radial shape blended between two tints, then optionally normalized like the URP shader.',

  view: 'flat',

  properties: [
    { id: 'normalizeOn', label: 'Normalize', type: 'checkbox', default: false },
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
      const tintA = vec3<f32>(0.910, 0.933, 0.961);
      const tintB = vec3<f32>(0.180, 0.561, 0.878);

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        // remap(uv, 0..1 -> -1..1), then radial falloff around the center.
        let s = uv * 2.0 - vec2<f32>(1.0);
        let lerpShape = clamp(1.0 - distance(s, vec2<f32>(0.0)), 0.0, 1.0);

        var col = mix(tintA, tintB, lerpShape);

        if (uniforms.normalizeOn > 0.5) {
          col = normalize(col);
        }

        return vec4<f32>(col, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
