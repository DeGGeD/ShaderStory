/* ============================================================================
   ValueNoise2D.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Patterns_Noise_Value_2D.shader. Value noise hashes each
   lattice corner to a single random value and blends the four neighbours with
   a smoothstep curve, which is the cheapest noise on this list. The URP
   animate toggle and its speed range become one speed slider here; a speed of
   zero matches the static look of the toggle being off.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Value Noise 2D',
  subtitle: 'One hash per lattice corner, blended with a smoothstep curve. The cheapest noise of the set.',

  view: 'flat',

  properties: [
    { id: 'noiseScale', label: 'Noise Scale', type: 'slider', min: 0.1, max: 50.0, step: 0.5, default: 10.0 },
    { id: 'strength', label: 'Strength', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 1.0 },
    { id: 'contrast', label: 'Contrast', type: 'slider', min: 0.1, max: 5.0, step: 0.01, default: 1.0 },
    { id: 'animSpeed', label: 'Anim Speed', type: 'slider', min: 0.0, max: 2.0, step: 0.01, default: 0.25 },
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
      // A single sine hash maps any 2D point to a random value in 0..1.
      fn random2(st: vec2<f32>) -> f32 {
        return fract(sin(dot(st, vec2<f32>(127.1, 311.7))) * 43758.5453);
      }

      // Smoothstep blend of the four corner values, same structure as the URP.
      fn noise(st: vec2<f32>, t: f32) -> f32 {
        let i = floor(st);
        let f = fract(st);
        let u = f * f * (3.0 - 2.0 * f);
        let timeOffset = vec2<f32>(t, t);
        let n00 = random2(i + vec2<f32>(0.0, 0.0) + timeOffset);
        let n10 = random2(i + vec2<f32>(1.0, 0.0) + timeOffset);
        let n01 = random2(i + vec2<f32>(0.0, 1.0) + timeOffset);
        let n11 = random2(i + vec2<f32>(1.0, 1.0) + timeOffset);
        return mix(mix(n00, n10, u.x), mix(n01, n11, u.x), u.y);
      }

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        let st = uv * uniforms.noiseScale;

        var t = 0.0;
        if (uniforms.animSpeed > 0.0) {
          let raw = uniforms.time * uniforms.animSpeed * 0.1;
          t = raw - 1000.0 * floor(raw / 1000.0);
        }

        var mask = noise(st, t);
        mask = clamp(pow(mask, uniforms.contrast), 0.0, 1.0) * uniforms.strength;
        return vec4<f32>(mask, mask, mask, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});