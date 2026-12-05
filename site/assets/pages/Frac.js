/* ============================================================================
   Frac.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Func_Frac.shader from the chapter:
     return half4(frac(uv * UVTile), 0.0, 1.0)
   so red = frac(uv.x), green = frac(uv.y), blue stays 0. Properties mirror
   the URP block: _UVTile.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Frac',
  subtitle: 'The fractional part of a tiled UV, shown per channel like the URP shader.',

  view: 'flat',

  properties: [
    { id: 'uVTile', label: 'UV Tile', type: 'slider', min: 0.5, max: 10.0, step: 0.1, default: 1.0 },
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
        let f = fract(uv * uniforms.uVTile);
        return vec4<f32>(f.x, f.y, 0.0, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
