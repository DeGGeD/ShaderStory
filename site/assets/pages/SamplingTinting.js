/* ============================================================================
   SamplingTinting.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Textures_Basics_SamplingTinting.shader:
     tex  = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, IN.uv)
     col  = _BaseColor.rgb * tex.rgb
   The multiply is the whole lesson: the texture supplies the pattern and the
   color supplies the hue. The texture is generated procedurally on the page
   (concentric rings on a neutral field) so the tint reads as a clean multiply
   with no built-in hue of its own.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Sampling & Tinting',
  subtitle: 'Sample the texture at the UV, then multiply by the tint. The two lines every texture shader is built on.',

  view: 'flat',

  properties: [
    { id: 'tint', label: 'Tint', type: 'color', default: '#ffffff' },
  ],

  textures: [
    {
      id: 'mainTex',
      size: 256,
      wrap: 'repeat',
      filter: 'linear',
      // Concentric rings on a neutral field: no built-in hue, so the tint
      // multiply is the only source of color in the output.
      generate(u, v) {
        const dx = u - 0.5;
        const dy = v - 0.5;
        const d = Math.hypot(dx, dy);
        const ring = 0.5 + 0.5 * Math.sin(d * 80.0);
        const edge = 0.5 + 0.5 * Math.sin(u * 40.0) * Math.sin(v * 40.0);
        const g = 0.65 * ring + 0.35 * edge;
        return [g, g, g, 1];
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
        // The sample: one question with two parts, where (the UV) and how
        // (the sampler), answered in a single instruction.
        let tex = textureSample(tex_mainTex, samp_mainTex, uv);

        // The tint: a plain multiply, which is why it is the right operation.
        // Each channel of the color scales one channel of the texel.
        let tint = vec3<f32>(uniforms.tintR, uniforms.tintG, uniforms.tintB);
        return vec4<f32>(tint * tex.rgb, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});