/* ============================================================================
   FilteringMipmaps.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of the URP fragment's two sampling paths. Standard hands the
   UVs to the hardware, which picks the mip level from how fast the UVs change
   across the screen. FixedLOD skips the derivative math entirely and samples
   an explicit level; the slider arrives as a float, so it is rounded to a
   whole number before it reaches the sampler.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Filtering & Mipmaps',
  subtitle: 'The sample picks the rule and the slider picks the level. Zoom out or raise the level to blur.',

  view: 'flat',

  properties: [
    { id: 'mode', label: 'Mode', type: 'select', options: ['Standard', 'FixedLOD'], default: 0 },
    { id: 'mipLevel', label: 'Fixed Mip Level', type: 'slider', min: 0.0, max: 8.0, step: 1.0, default: 0.0 },
    { id: 'baseColor', label: 'Base Color', type: 'color', default: '#ffffff' },
  ],

  textures: [
    {
      id: 'mainTex',
      size: 256,
      wrap: 'repeat',
      filter: 'linear',
      mipmapFilter: 'linear',
      mipmaps: true,
      // A fine stripe pair with a period of two texels: high enough frequency
      // that every downsample level visibly softens it into gray.
      generate(u, v) {
        const s = Math.sin((u + v) * 6.28318530718 * 32.0);
        const g = 0.5 + 0.5 * s;
        return [g, g, g, 1];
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
        var col: vec3<f32>;
        if (uniforms.mode < 0.5) {
          // Standard path: hardware derivatives pick the mip level from how
          // fast UVs change across the screen.
          col = textureSample(tex_mainTex, samp_mainTex, uv).rgb;
        } else {
          // Explicit level: no derivative math happens at all. The slider
          // arrives as a float, so round it before handing it over.
          let level = round(uniforms.mipLevel);
          col = textureSampleLevel(tex_mainTex, samp_mainTex, uv, level).rgb;
        }

        let tint = vec3<f32>(uniforms.baseColorR, uniforms.baseColorG, uniforms.baseColorB);
        return vec4<f32>(tint * col, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});