/* ============================================================================
   ColorData.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of the URP fragment: sample the texture, optionally apply the
   manual gamma branch, then narrow the result to one channel. Keeping v as a
   vec3 matters; assigning the texel's rgb to a scalar would silently truncate
   to the red channel and the hardware would not warn about it.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Color Data & Sampling',
  subtitle: 'A texel is four numbers. Pick a channel to inspect, or force the manual gamma branch to compare.',

  view: 'flat',

  properties: [
    { id: 'channel', label: 'Channel', type: 'select', options: ['Red', 'Green', 'Blue', 'Alpha', 'RGB'], default: 4 },
    { id: 'decode', label: 'Decode', type: 'select', options: ['Linear', 'sRGB'], default: 1 },
    { id: 'baseColor', label: 'Base Color', type: 'color', default: '#ffffff' },
  ],

  textures: [
    {
      id: 'mainTex',
      size: 256,
      wrap: 'repeat',
      filter: 'linear',
      // A test tile where every channel carries a different pattern: horizontal
      // stripes in red, vertical in green, a checker in blue and a radial
      // falloff in alpha, so switching channel swaps the whole picture.
      generate(u, v) {
        const r = 0.5 + 0.5 * Math.sin(u * 6.28318530718 * 4.0);
        const g = 0.5 + 0.5 * Math.sin(v * 6.28318530718 * 4.0);
        const cx = Math.floor(u * 32.0);
        const cy = Math.floor(v * 32.0);
        const b = ((cx + cy) % 2) === 0 ? 0.85 : 0.15;
        const dx = u - 0.5;
        const dy = v - 0.5;
        const a = Math.min(1, Math.max(0, 1.0 - Math.hypot(dx, dy) * 1.6));
        return [r, g, b, a];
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
        // The sample arrives already decoded if the texture was imported as
        // sRGB color data; a data texture arrives raw.
        var tex = textureSample(tex_mainTex, samp_mainTex, uv);

        // Manual decode branch: only for comparison while tuning import
        // settings, never ship this in a hot shader. A swizzle is not an
        // lvalue, so the decoded channels rebuild the whole vector.
        if (uniforms.decode < 0.5) {
          tex = vec4<f32>(pow(tex.rgb, vec3<f32>(2.2)), tex.a);
        }

        // Default shows everything; each enum value narrows to one channel so
        // masks and single channel maps can be inspected.
        var v = tex.rgb;
        if (uniforms.channel < 0.5) {
          v = tex.rrr;
        } else if (uniforms.channel < 1.5) {
          v = tex.ggg;
        } else if (uniforms.channel < 2.5) {
          v = tex.bbb;
        } else if (uniforms.channel < 3.5) {
          v = tex.aaa;
        }

        let tint = vec3<f32>(uniforms.baseColorR, uniforms.baseColorG, uniforms.baseColorB);
        return vec4<f32>(tint * v, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});