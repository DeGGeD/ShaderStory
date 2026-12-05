/* ============================================================================
   Stripes.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Patterns_Stripes.shader:
     uvs = frac(uv * Tiling.xy + Tiling.zw)
     a = step(EdgeOffset, uvs)
     b = step(EdgeOffset, 1.0 - uvs)
     col = a.x * a.y * b.x * b.y           (grayscale cell mask)
   The URP Tiling vector defaults to (5, 5, 0, 0); the offset components are
   frozen at 0 to keep the panel compact.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Stripes',
  subtitle: 'frac(uv * tiling) cuts each tile with two step()s per axis. Same math as the URP shader.',

  view: 'flat',

  properties: [
    { id: 'tilingX', label: 'Tiling X', type: 'slider', min: 1.0, max: 20.0, step: 1.0, default: 5.0 },
    { id: 'tilingY', label: 'Tiling Y', type: 'slider', min: 1.0, max: 20.0, step: 1.0, default: 5.0 },
    { id: 'edgeOffset', label: 'Edge Offset', type: 'slider', min: 0.0, max: 0.5, step: 0.01, default: 0.15 },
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
        let uvs = fract(uv * vec2<f32>(uniforms.tilingX, uniforms.tilingY));

        let a = step(vec2<f32>(uniforms.edgeOffset), uvs);
        let b = step(vec2<f32>(uniforms.edgeOffset), vec2<f32>(1.0) - uvs);
        let col = a.x * a.y * b.x * b.y;
        return vec4<f32>(col, col, col, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
