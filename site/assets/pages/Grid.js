/* ============================================================================
   Grid.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Patterns_Grid.shader:
     uvs = frac(uv * Tiling.xy + Tiling.zw)
     uvs = abs(uvs * 2.0 - 1.0) - EdgeLength
     uvs = 1.0 - uvs / fwidth(uvs)
     col = saturate(min(uvs.x, uvs.y))      (grayscale cell border mask)
   The URP Tiling vector defaults to (4, 4, 0, 0); the offset components are
   frozen at 0 to keep the panel compact.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Grid',
  subtitle: 'frac() tiles the UVs, then fwidth() draws a screen-independent border per cell. Same math as the URP shader.',

  view: 'flat',

  properties: [
    { id: 'tilingX', label: 'Tiling X', type: 'slider', min: 1.0, max: 16.0, step: 1.0, default: 4.0 },
    { id: 'tilingY', label: 'Tiling Y', type: 'slider', min: 1.0, max: 16.0, step: 1.0, default: 4.0 },
    { id: 'edgeLength', label: 'Edge Length', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 0.5 },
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
        var uvs = fract(uv * vec2<f32>(uniforms.tilingX, uniforms.tilingY));

        // Distance from the cell border, widened or shrunk by EdgeLength.
        uvs = abs((uvs * 2.0) - vec2<f32>(1.0)) - vec2<f32>(uniforms.edgeLength);

        // fwidth gives the per-pixel derivative: the border keeps a constant
        // screen-space thickness no matter how the cells are scaled.
        uvs = vec2<f32>(1.0) - uvs / fwidth(uvs);

        let col = clamp(min(uvs.x, uvs.y), 0.0, 1.0);
        return vec4<f32>(col, col, col, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
