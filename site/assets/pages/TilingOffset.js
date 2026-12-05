/* ============================================================================
   TilingOffset.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Textures_Basics_TilingOffset.shader:
     uv = IN.uv * _Tiling + _Offset          (scale first, then shift)
     tex = SAMPLE_TEXTURE2D(_MainTex, uv)
     col = _BaseColor.rgb * tex.rgb
   The sampled texture is generated procedurally on the page (a UV test tile
   with quadrant colors, a border and a center dot) so tiling and offset are
   easy to read. _BaseColor stays white; Repeat wrap matches the shader note.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Tiling & Offset',
  subtitle: 'uv * tiling + offset before sampling. Order matters: scaling first is not the same as shifting first.',

  view: 'flat',

  properties: [
    { id: 'tilingX', label: 'Tiling X', type: 'slider', min: 0.25, max: 8.0, step: 0.25, default: 1.0 },
    { id: 'tilingY', label: 'Tiling Y', type: 'slider', min: 0.25, max: 8.0, step: 0.25, default: 1.0 },
    { id: 'offsetX', label: 'Offset X', type: 'slider', min: -1.0, max: 1.0, step: 0.01, default: 0.0 },
    { id: 'offsetY', label: 'Offset Y', type: 'slider', min: -1.0, max: 1.0, step: 0.01, default: 0.0 },
  ],

  textures: [
    {
      id: 'mainTex',
      size: 256,
      wrap: 'repeat',
      filter: 'linear',
      // A UV test tile: quadrant colors, a light border and a center dot.
      generate(u, v) {
        const b = 0.08; // border half-width
        const inBorder = u < b || u > 1 - b || v < b || v > 1 - b;
        if (inBorder) return [0.93, 0.95, 0.97, 1];
        const dx = u - 0.5, dy = v - 0.5;
        if (dx * dx + dy * dy < 0.012) return [0.25, 0.84, 0.45, 1]; // center dot
        const right = u > 0.5, top = v > 0.5;
        if (!right && !top) return [0.06, 0.42, 0.28, 1];
        if (right && !top) return [0.10, 0.20, 0.35, 1];
        if (!right && top) return [0.35, 0.55, 0.20, 1];
        return [0.13, 0.30, 0.50, 1];
      },
    },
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
        // Scale first, then shift: (uv * tiling + offset) is not the same
        // surface as ((uv + offset) * tiling).
        let uvT = uv * vec2<f32>(uniforms.tilingX, uniforms.tilingY)
                  + vec2<f32>(uniforms.offsetX, uniforms.offsetY);

        let tex = textureSample(tex_mainTex, samp_mainTex, uvT);
        return vec4<f32>(tex.rgb, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
