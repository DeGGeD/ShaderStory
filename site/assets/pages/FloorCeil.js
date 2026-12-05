/* ============================================================================
   FloorCeil.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Func_FloorCeil.shader from the chapter:
     uvs = saturate(frac(uv * UVTile) - 0.5)
     uvs_remap = The remap helper maps the uvs from 0..1 into 0..RemapFactor.
     ceil / floor applied in that order, then col = saturate(mul(uvs, q))
   (HLSL mul(float2, float2) is a dot product.) Grayscale output. Properties
   mirror the URP block: _UVTile, _RemapFactor, [Toggle(USE_CEIL)],
   [Toggle(USE_FLOOR)].
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Floor & Ceil',
  subtitle: 'Quantizes a tiled UV diamond with ceil or floor, then multiplies the axes.',

  view: 'flat',

  properties: [
    { id: 'uVTile', label: 'UV Tile', type: 'slider', min: 0.5, max: 10.0, step: 0.1, default: 1.0 },
    { id: 'remapFactor', label: 'Remap Factor', type: 'slider', min: 2.0, max: 10.0, step: 0.1, default: 3.0 },
    { id: 'useCeil', label: 'Use Ceil', type: 'checkbox', default: false },
    { id: 'useFloor', label: 'Use Floor', type: 'checkbox', default: false },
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
        var uvs = fract(uv * uniforms.uVTile) - vec2<f32>(0.5);
        uvs = clamp(uvs, vec2<f32>(0.0), vec2<f32>(1.0));

        // The remap helper maps the uvs from 0..1 into 0..RemapFactor.
        var q = uvs * uniforms.remapFactor;

        if (uniforms.useCeil > 0.5) {
          q = ceil(q);
        }
        if (uniforms.useFloor > 0.5) {
          q = floor(q);
        }

        // HLSL mul(float2, float2) is a dot product; saturate clips on screen.
        let col = clamp(dot(uvs, q), 0.0, 1.0);
        return vec4<f32>(col, col, col, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
