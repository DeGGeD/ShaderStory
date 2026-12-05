/* ============================================================================
   Lerp.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Func_Lerp.shader from the chapter:
     return half4(lerp(_Tint_01.xyz, _Tint_02.xyz, uv.x), 1.0)
   The factor is purely uv.x; the interactivity lives in the two tints, just
   like the URP Properties block (_Tint_01 red, _Tint_02 blue).
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Lerp',
  subtitle: 'lerp(tint01, tint02, uv.x): a straight blend across the axis. Pick both tints.',

  view: 'flat',

  properties: [
    { id: 'tint01', label: 'Tint_01', type: 'color', default: '#ff0000' },
    { id: 'tint02', label: 'Tint_02', type: 'color', default: '#0000ff' },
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
      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        let tintA = vec3<f32>(uniforms.tint01R, uniforms.tint01G, uniforms.tint01B);
        let tintB = vec3<f32>(uniforms.tint02R, uniforms.tint02G, uniforms.tint02B);
        return vec4<f32>(mix(tintA, tintB, uv.x), 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
