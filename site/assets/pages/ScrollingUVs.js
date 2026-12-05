/* ============================================================================
   ScrollingUVs.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Textures_Time_ScrollingUVs.shader:
     flow = frac(_Time.y * 0.5) * 2.0 * _Flow     (wrapped, bounded offset)
     a = SAMPLE(_MainTex, uv + flow)
     counter mode: color = max(a, SAMPLE(_CounterTex, uv - flow))
   Both textures are generated procedurally on the page (A: grid lines,
   B: diagonal stripes) so the flow, and the counter-drift max() blend,
   are easy to read. _BaseColor stays white; Repeat wrap on both.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Scrolling UVs',
  subtitle: 'frac(_Time.y * 0.5) keeps the flow bounded forever. Counter drift blends a second texture scrolling the other way with max().',

  view: 'flat',

  properties: [
    { id: 'flowX', label: 'Flow X', type: 'slider', min: -1.0, max: 1.0, step: 0.05, default: 0.2 },
    { id: 'flowY', label: 'Flow Y', type: 'slider', min: -1.0, max: 1.0, step: 0.05, default: 0.2 },
    { id: 'counterDrift', label: 'Counter Drift', type: 'checkbox', default: false },
  ],

  textures: [
    {
      id: 'mainTex',
      size: 256,
      wrap: 'repeat',
      filter: 'linear',
      // Texture A draws soft grid lines on a dark field.
      generate(u, v) {
        const g = 0.06;
        const fu = (u * 4) % 1, fv = (v * 4) % 1;
        const line = (fu < g || fu > 1 - g || fv < g || fv > 1 - g) ? 0.35 : 0.0;
        return [0.07 + line, 0.12 + line, 0.18 + line, 1];
      },
    },
    {
      id: 'counterTex',
      size: 256,
      wrap: 'repeat',
      filter: 'linear',
      // B: diagonal stripes, clearly different from A so max() interference
      // shows as moire.
      generate(u, v) {
        const s = ((u + v) * 6) % 1;
        const band = s < 0.5 ? 0.55 : 0.12;
        return [band * 0.5, band * 0.9, band * 0.6, 1];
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
        // Wrapped time: frac keeps the offset bounded so precision never
        // degrades, no matter how long the page has been open.
        let flow = fract(uniforms.time * 0.5) * 2.0 * vec2<f32>(uniforms.flowX, uniforms.flowY);

        let a = textureSample(tex_mainTex, samp_mainTex, uv + flow);
        var color = a.rgb;

        if (uniforms.counterDrift > 0.5) {
          // Counter drift: the second texture scrolls against the first.
          // max() blending produces moire-like interference that reads as
          // energy or current without any extra textures.
          let b = textureSample(tex_counterTex, samp_counterTex, uv - flow);
          color = max(a.rgb, b.rgb);
        }

        return vec4<f32>(color, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
