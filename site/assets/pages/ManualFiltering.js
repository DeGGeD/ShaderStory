/* ============================================================================
   ManualFiltering.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of the URP fragment: sample the mask, sample the sharp texel,
   average a 3x3 neighborhood by hand, then lerp between sharp and blurred
   gated by mask * strength. The tap step is one texel of the source texture,
   expressed in UV, which is what the URP's _TexSize vector encodes.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Manual Filtering',
  subtitle: 'A hand-made 3x3 blur: nine samples, one average, and a mask that decides where it shows.',

  view: 'flat',

  properties: [
    { id: 'strength', label: 'Blur Strength', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 1.0 },
    { id: 'baseColor', label: 'Base Color', type: 'color', default: '#ffffff' },
  ],

  textures: [
    {
      id: 'mainTex',
      size: 256,
      wrap: 'repeat',
      filter: 'linear',
      // Per-texel value noise: every tap of the box average lands on a
      // different random value, so the average reads as a clear softening.
      generate(u, v) {
        const x = Math.floor(u * 256.0);
        const y = Math.floor(v * 256.0);
        const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
        const g = h - Math.floor(h);
        return [g, g, g, 1];
      },
    },
    {
      id: 'maskTex',
      size: 256,
      wrap: 'clamp',
      filter: 'linear',
      // A soft radial blob: white in the center keeps the blur fully on,
      // black at the edges leaves the texel sharp.
      generate(u, v) {
        const dx = u - 0.5;
        const dy = v - 0.5;
        const d = Math.min(1, Math.max(0, 1.0 - Math.hypot(dx, dy) * 2.2));
        const m = d * d * (3.0 - 2.0 * d);
        return [m, m, m, 1];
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
      const TEX_SIZE: f32 = 256.0;

      // One texel is one pixel of the source texture expressed in UV, so
      // offsetting by it moves exactly one tap per loop step.
      fn manualBlur(uv: vec2<f32>) -> vec3<f32> {
        let stepSize = 1.0 / TEX_SIZE;
        var sum = vec3<f32>(0.0);
        for (var y: i32 = -1; y <= 1; y = y + 1) {
          for (var x: i32 = -1; x <= 1; x = x + 1) {
            let offset = vec2<f32>(f32(x), f32(y)) * stepSize;
            sum = sum + textureSample(tex_mainTex, samp_mainTex, uv + offset).rgb;
          }
        }
        return sum / 9.0;   // box average: equal weight on all nine taps
      }

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        let mask = textureSample(tex_maskTex, samp_maskTex, uv).r;
        let sharp = textureSample(tex_mainTex, samp_mainTex, uv).rgb;
        let blurred = manualBlur(uv);

        // The mask gates the blend so the effect can be localized.
        let color = mix(sharp, blurred, mask * uniforms.strength);
        let tint = vec3<f32>(uniforms.baseColorR, uniforms.baseColorG, uniforms.baseColorB);
        return vec4<f32>(tint * color, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});