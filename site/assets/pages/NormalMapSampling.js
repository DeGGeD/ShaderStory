/* ============================================================================
   NormalMapSampling.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of the URP fragment's three visualization views. Packed shows
   the storage format as is. Unpacked applies the double-minus-one-then-
   renormalize that UnpackNormal does, and remaps back to 0..1 so the result
   is displayable. LinearVsSrgb shows what the data looks like after a wrong
   sRGB decode, so midtones crush and the normals tilt.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Normal Map Sampling',
  subtitle: 'Three views of one texture: the packed bytes, the unpacked normal, and a wrongly decoded variant.',

  view: 'flat',

  properties: [
    { id: 'view', label: 'View', type: 'select', options: ['Packed', 'Unpacked', 'LinearVsSrgb'], default: 1 },
    { id: 'baseColor', label: 'Base Color', type: 'color', default: '#808099' },
  ],

  textures: [
    {
      id: 'normalTex',
      size: 256,
      wrap: 'repeat',
      filter: 'linear',
      // A smooth wave field used as a height source; its analytic gradient
      // becomes the normal, packed into 0..1 the way an importer would.
      generate(u, v) {
        const a = 6.28318530718 * 2.0;
        const h = Math.sin(u * a) * Math.sin(v * a);
        const dx = a * Math.cos(u * a) * Math.sin(v * a);
        const dy = a * Math.sin(u * a) * Math.cos(v * a);
        let nx = -dx;
        let ny = -dy;
        let nz = 1.0;
        const inv = 1.0 / Math.hypot(nx, ny, nz);
        nx *= inv; ny *= inv; nz *= inv;
        return [nx * 0.5 + 0.5, ny * 0.5 + 0.5, nz * 0.5 + 0.5, 1];
      },
    },
  ],

  shaders: {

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
        // Raw sample: components live in 0..1 even though they encode a
        // direction that ranges over -1..1.
        let packed = textureSample(tex_normalTex, samp_normalTex, uv).rgb;

        var outCol = packed;   // Packed mode: show the storage format as is
        if (uniforms.view > 0.5 && uniforms.view < 1.5) {
          // UnpackNormal does double minus one plus renormalize, then the
          // result is remapped back to 0..1 so it is displayable.
          let n = normalize(packed * 2.0 - 1.0);
          outCol = n * 0.5 + 0.5;
        } else if (uniforms.view >= 1.5) {
          // What the data looks like after a wrong sRGB decode: midtones
          // crush and the normals tilt.
          outCol = pow(packed, vec3<f32>(2.2)) * 0.5 + 0.5;
        }

        let tint = vec3<f32>(uniforms.baseColorR, uniforms.baseColorG, uniforms.baseColorB);
        return vec4<f32>(tint * outCol, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});