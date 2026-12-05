/* ============================================================================
   TimeBlending.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Textures_Time_TimeBlending.shader:
     phase = frac(_Time.y / _Duration)
     tri = abs(1.0 - 2.0 * phase)               (ping-pong triangle wave)
     w = smoothstep(0, 1, mode ? tri : phase)
     color = lerp(sample(A, uv), sample(B, uv), w)
   Both textures are generated procedurally on the page (A: horizontal bands,
   B: radial rings) so the crossfade is easy to read. _BaseColor stays white.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Time Blending',
  subtitle: 'A phase derived from wrapped time drives a lerp between two textures. Ping pong mode runs a triangle wave so the loop never jumps.',

  view: 'flat',

  properties: [
    { id: 'pingPong', label: 'Ping Pong', type: 'checkbox', default: true },
    { id: 'duration', label: 'Cycle Duration (s)', type: 'slider', min: 1.0, max: 20.0, step: 0.5, default: 6.0 },
  ],

  textures: [
    {
      id: 'texA',
      size: 256,
      wrap: 'repeat',
      filter: 'linear',
      // Texture A is a stack of horizontal bands across the tile.
      generate(u, v) {
        const band = (v * 6 % 1) < 0.5 ? 0.65 : 0.15;
        return [band * 0.55, band * 0.85, band * 0.95, 1];
      },
    },
    {
      id: 'texB',
      size: 256,
      wrap: 'repeat',
      filter: 'linear',
      // Texture B is a set of radial rings around the center.
      generate(u, v) {
        const d = Math.hypot(u - 0.5, v - 0.5);
        const ring = (d * 8 % 1) < 0.5 ? 0.7 : 0.18;
        return [ring * 0.95, ring * 0.6, ring * 0.25, 1];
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
        // Bounded phase: 0 at the start of each cycle, rising to 1.
        let phase = fract(uniforms.time / uniforms.duration);

        // Triangle wave for ping pong: runs 0 to 1 in the first half of the
        // cycle and back down in the second, so the loop point is continuous
        // instead of snapping from B to A.
        let tri = abs(1.0 - 2.0 * phase);

        // smoothstep eases both ends of the ramp; the checkbox picks the curve.
        var w: f32;
        if (uniforms.pingPong > 0.5) {
          w = smoothstep(0.0, 1.0, tri);
        } else {
          w = smoothstep(0.0, 1.0, phase);
        }

        let a = textureSample(tex_texA, samp_texA, uv);
        let b = textureSample(tex_texB, samp_texB, uv);
        let color = mix(a.rgb, b.rgb, w);

        return vec4<f32>(color, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
