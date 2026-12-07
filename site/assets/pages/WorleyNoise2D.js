/* ============================================================================
   WorleyNoise2D.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Patterns_Noise_Worley_2D.shader. Worley returns the
   distance to the nearest jittered feature point, and the fragment stage turns
   that distance into an inverted ramp. The URP contrast property sits at its
   default of one, so the pow step is dropped here and the panel keeps the four
   knobs that change the look the most.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Worley Noise 2D',
  subtitle: 'The distance to the nearest seed becomes brightness; the jitter knob scatters seeds inside their cells.',

  view: 'flat',

  properties: [
    { id: 'noiseScale', label: 'Noise Scale', type: 'slider', min: 1.0, max: 50.0, step: 1.0, default: 20.0 },
    { id: 'jitter', label: 'Jitter', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 0.8 },
    { id: 'animSpeed', label: 'Anim Speed', type: 'slider', min: 0.0, max: 2.0, step: 0.01, default: 0.25 },
    { id: 'strength', label: 'Strength', type: 'slider', min: 0.0, max: 2.0, step: 0.01, default: 1.0 },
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
      fn hash2(p: vec2<f32>) -> vec2<f32> {
        let d = vec2<f32>(dot(p, vec2<f32>(127.1, 311.7)), dot(p, vec2<f32>(269.5, 183.3)));
        return fract(sin(d) * 43758.5453123);
      }

      // Each cell owns a feature point near its centre; animation adds a slow
      // per-cell sine drift on top of the static jitter, then clamps the sum.
      fn jitteredPosition(cellPos: vec2<f32>, t: f32, animated: bool) -> vec2<f32> {
        let baseHash = hash2(cellPos);
        var jitterOffset = (baseHash - 0.5) * uniforms.jitter;
        if (animated) {
          let animHash = hash2(cellPos + 100.0);
          let animOffset = sin(t * 0.8 + animHash * 6.283185) * 0.2 * uniforms.jitter;
          jitterOffset = jitterOffset + animOffset;
        }
        jitterOffset = clamp(jitterOffset, vec2<f32>(-0.45), vec2<f32>(0.45));
        return vec2<f32>(0.5) + jitterOffset;
      }

      fn worleyNoise(uv: vec2<f32>, t: f32, animated: bool) -> f32 {
        let gridPos = floor(uv);
        let localPos = fract(uv);
        var minDist = 10.0;
        for (var y: i32 = -1; y <= 1; y = y + 1) {
          for (var x: i32 = -1; x <= 1; x = x + 1) {
            let neighbor = vec2<f32>(f32(x), f32(y));
            let cellPos = gridPos + neighbor;
            let featurePoint = jitteredPosition(cellPos, t, animated);
            let diff = neighbor + featurePoint - localPos;
            minDist = min(minDist, length(diff));
          }
        }
        return minDist;
      }

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        let uvs = uv * uniforms.noiseScale;

        var t = 0.0;
        if (uniforms.animSpeed > 0.0) {
          t = uniforms.time * uniforms.animSpeed * 0.1;
        }

        var mask = worleyNoise(uvs, t, uniforms.animSpeed > 0.0);
        mask = 1.0 - clamp(mask, 0.0, 1.0);
        mask = clamp(mask * uniforms.strength, 0.0, 1.0);
        return vec4<f32>(mask, mask, mask, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});