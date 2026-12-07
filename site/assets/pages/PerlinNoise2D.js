/* ============================================================================
   PerlinNoise2D.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Patterns_Noise_Perlin_2D.shader. The URP shader keeps
   four shaping knobs plus an animate toggle with an offset speed vector, so
   this port exposes scale, strength, contrast and a single speed slider.
   A speed of zero reproduces the static look of the toggle being off.
   The URP seed property is fixed here at its default value of 42, because a
   live seed knob would reshuffle the whole lattice on every step.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Perlin Noise 2D',
  subtitle: 'Gradient noise on a lattice: four corner gradients, dot products and a smoothstep fade blend them.',

  view: 'flat',

  properties: [
    { id: 'noiseScale', label: 'Noise Scale', type: 'slider', min: 1.0, max: 30.0, step: 1.0, default: 5.0 },
    { id: 'strength', label: 'Strength', type: 'slider', min: 0.0, max: 5.0, step: 0.01, default: 1.0 },
    { id: 'contrast', label: 'Contrast', type: 'slider', min: 0.1, max: 5.0, step: 0.01, default: 1.0 },
    { id: 'animSpeed', label: 'Anim Speed', type: 'slider', min: 0.0, max: 2.0, step: 0.01, default: 0.25 },
  ],

  shaders: {

    /* Pass-through vertex stage: the URP multiplies uvs by the scale inside
       its vertex function, and folding that step into the fragment stage here
       produces the same image with one less moving part. */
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
      const SEED: f32 = 42.0;

      // The hash turns a lattice corner into a pseudo-random gradient vector.
      fn hash(p: vec2<f32>) -> vec2<f32> {
        let s = p + SEED;
        let d = vec2<f32>(dot(s, vec2<f32>(127.1, 311.7)), dot(s, vec2<f32>(269.5, 183.3)));
        return fract(sin(d) * 43758.5453) * 2.0 - 1.0;
      }

      // The classic smoothstep fade keeps the interpolated field continuous.
      fn fade(t: f32) -> f32 {
        return t * t * (3.0 - 2.0 * t);
      }

      // Bilinear blend of the four corner gradients, same as the URP version.
      fn perlin2D(p: vec2<f32>) -> f32 {
        let i = floor(p);
        let f = fract(p);
        let ga = hash(i + vec2<f32>(0.0, 0.0));
        let gb = hash(i + vec2<f32>(1.0, 0.0));
        let gc = hash(i + vec2<f32>(0.0, 1.0));
        let gd = hash(i + vec2<f32>(1.0, 1.0));
        let da = dot(ga, f - vec2<f32>(0.0, 0.0));
        let db = dot(gb, f - vec2<f32>(1.0, 0.0));
        let dc = dot(gc, f - vec2<f32>(0.0, 1.0));
        let dd = dot(gd, f - vec2<f32>(1.0, 1.0));
        let u = vec2<f32>(fade(f.x), fade(f.y));
        let x1 = mix(da, db, u.x);
        let x2 = mix(dc, dd, u.x);
        return mix(x1, x2, u.y);
      }

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        var samplePos = uv * uniforms.noiseScale;

        // The URP adds a wrapped time offset when the keyword is on; a speed of
        // zero leaves the sample position untouched, exactly like the off state.
        if (uniforms.animSpeed > 0.0) {
          let t = uniforms.time * uniforms.animSpeed;
          let wrapped = t - 1000.0 * floor(t / 1000.0);
          samplePos = samplePos + vec2<f32>(wrapped, wrapped);
        }

        var mask = perlin2D(samplePos);
        mask = mask * 0.5 + 0.5;
        mask = exp2(uniforms.contrast * log2(mask + 1e-4));
        mask = mask * uniforms.strength;
        return vec4<f32>(mask, mask, mask, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});