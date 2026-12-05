/* ============================================================================
   SineCosine.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Func_SineCosine.shader from the chapter:
     time = _TimeParameters.x * Frequency        (_TimeParameters.x is seconds)
     oscillation = sin(time) or cos(time)
     shape = saturate(1 - distance(remap(uv, 0..1 -> -1..1), 0))
     col = (oscillation - 1) + shape             grayscale radial pulse
   Properties mirror the URP block: _Frequency, [Toggle(USE_COSINE)].
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Sine & Cosine',
  subtitle: 'A radial pulse driven by sin or cos of time, exactly like the URP shader.',

  view: 'flat',

  properties: [
    { id: 'frequency', label: 'Frequency', type: 'slider', min: 0.01, max: 10.0, step: 0.05, default: 1.0 },
    { id: 'useCosine', label: 'Use Cosine', type: 'checkbox', default: false },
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
        let time = uniforms.time * uniforms.frequency;

        var oscillation: f32;
        if (uniforms.useCosine > 0.5) {
          oscillation = cos(time);
        } else {
          oscillation = sin(time);
        }

        // remap(uv, 0..1 -> -1..1), then radial falloff around the center.
        let shape2 = uv * 2.0 - vec2<f32>(1.0);
        let shape = clamp(1.0 - distance(vec2<f32>(0.0), shape2), 0.0, 1.0);

        oscillation = (oscillation - 1.0) + shape;
        let col = clamp(oscillation, 0.0, 1.0);
        return vec4<f32>(col, col, col, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
