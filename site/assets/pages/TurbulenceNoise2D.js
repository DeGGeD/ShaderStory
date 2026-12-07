/* ============================================================================
   TurbulenceNoise2D.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Patterns_Noise_Turbulence_2D.shader. Turbulence stacks
   abs() simplex octaves with doubling frequency and halving amplitude, and
   every octave samples at its own animated offset. The shape speed, the octave
   time offset and the scale variation stay at their URP defaults as fixed
   constants, so the panel keeps scale, octaves, speed and strength.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Turbulence 2D',
  subtitle: 'Fractal turbulence: abs() simplex octaves stacked with doubling frequency and halving amplitude.',

  view: 'flat',

  properties: [
    { id: 'noiseScale', label: 'Noise Scale', type: 'slider', min: 1.0, max: 50.0, step: 1.0, default: 20.0 },
    { id: 'octaves', label: 'Octaves', type: 'slider', min: 1.0, max: 5.0, step: 1.0, default: 2.0 },
    { id: 'animSpeed', label: 'Anim Speed', type: 'slider', min: 0.0, max: 2.0, step: 0.01, default: 0.25 },
    { id: 'strength', label: 'Strength', type: 'slider', min: 0.0, max: 20.0, step: 0.01, default: 1.0 },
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
      const SHAPE_ANIM_SPEED: f32 = 0.2;
      const OCTAVE_TIME_OFFSET: f32 = 1.0;
      const SCALE_VARIATION: f32 = 0.3;

      fn mod289(x: vec2<f32>) -> vec2<f32> { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      fn mod289v3(x: vec3<f32>) -> vec3<f32> { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      fn permute(x: vec3<f32>) -> vec3<f32> { return mod289v3(((x * 34.0) + 1.0) * x); }

      // The same simplex kernel the Simplex page uses, kept identical so the
      // two pages can be compared side by side in a browser.
      fn simplexNoise(v: vec2<f32>) -> f32 {
        let C = vec4<f32>(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
        let i = floor(v + dot(v, C.yy));
        let x0 = v - i + dot(i, C.xx);
        var i1: vec2<f32>;
        if (x0.x > x0.y) { i1 = vec2<f32>(1.0, 0.0); } else { i1 = vec2<f32>(0.0, 1.0); }
        let x1 = x0 - i1 + C.xx;
        let x2 = x0 - 1.0 + 2.0 * C.xx;
        let ii = mod289(i);
        let p = permute(permute(ii.y + vec3<f32>(0.0, i1.y, 1.0)) + ii.x + vec3<f32>(0.0, i1.x, 1.0));
        let xs = fract(p * C.w) * 2.0 - 1.0;
        let h = abs(xs) - 0.5;
        let ox = floor(xs + 0.5);
        let a0 = xs - ox;
        let g0 = vec2<f32>(a0.x, h.x);
        let g1 = vec2<f32>(a0.y, h.y);
        let g2 = vec2<f32>(a0.z, h.z);
        let t = max(0.5 - vec3<f32>(dot(x0, x0), dot(x1, x1), dot(x2, x2)), vec3<f32>(0.0));
        let t2 = t * t;
        let t4 = t2 * t2;
        let n = t4 * vec3<f32>(dot(g0, x0), dot(g1, x1), dot(g2, x2));
        return 70.0 * dot(n, vec3<f32>(1.0));
      }

      // The octave loop shifts and rescales every layer by its own sine of
      // time, which is what gives turbulence its boiling shape.
      fn turbulence(uv: vec2<f32>, octaves: i32, baseTime: f32) -> f32 {
        var sum = 0.0;
        var freq = 1.0;
        var amp = 1.0;
        for (var i: i32 = 0; i < octaves; i = i + 1) {
          let octaveTime = baseTime + f32(i) * OCTAVE_TIME_OFFSET;
          let timeOffset = vec2<f32>(
            sin(octaveTime * SHAPE_ANIM_SPEED) * 0.5,
            cos(octaveTime * SHAPE_ANIM_SPEED * 0.7) * 0.5
          );
          let scaleVariation = 1.0 + sin(octaveTime * SHAPE_ANIM_SPEED * 0.3) * SCALE_VARIATION;
          let n = abs(simplexNoise((uv + timeOffset) * freq * scaleVariation));
          sum = sum + n * amp;
          freq = freq * 2.0;
          amp = amp * 0.5;
        }
        return sum;
      }

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        var samplePos = uv * uniforms.noiseScale;

        var t = 0.0;
        if (uniforms.animSpeed > 0.0) {
          let raw = uniforms.time * uniforms.animSpeed;
          t = raw - 1000.0 * floor(raw / 1000.0);
        }

        var mask = clamp(turbulence(samplePos + vec2<f32>(t, t), i32(uniforms.octaves), t), 0.0, 1.0);
        mask = mask * uniforms.strength;
        return vec4<f32>(mask, mask, mask, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});