/* ============================================================================
   Exp.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Func_Exp_Graph.shader from the chapter:
     x = -uv.x * ExpFactor
     exp_output = saturate(exp2(x + 0.001)) or saturate(exp(x + 0.001))
     col = lerp(Tint01, Tint02, exp_output), optional graph line at uv.y
   Panel keeps the teaching knobs (factor, exp/exp2 toggle, graph toggle);
   _Tint01/_Tint02 and _GraphLineWidth are frozen as constants to keep the
   panel compact. The math mirrors the URP shader exactly.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Exp',
  subtitle: 'saturate(exp(-x * factor)) with an optional graph line, as in the URP shader.',

  view: 'flat',

  properties: [
    { id: 'expFactor', label: 'Exp Factor', type: 'slider', min: 0.01, max: 3.0, step: 0.01, default: 3.0 },
    { id: 'useExp2', label: 'Use Exp2', type: 'checkbox', default: false },
    { id: 'showGraph', label: 'Show Graph', type: 'checkbox', default: true },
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
      // The tint constants are frozen here; URP exposes them as properties.
      const tintA = vec3<f32>(0.063, 0.094, 0.137);
      const tintB = vec3<f32>(0.247, 0.839, 0.451);
      const graphLineWidth = 0.02;

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        let uvsX = -uv.x * uniforms.expFactor;
        var expOutput: f32;
        if (uniforms.useExp2 > 0.5) {
          expOutput = exp2(uvsX + 0.001);
        } else {
          expOutput = exp(uvsX + 0.001);
        }
        expOutput = clamp(expOutput, 0.0, 1.0);

        var col = mix(tintA, tintB, expOutput);

        if (uniforms.showGraph > 0.5) {
          let graphLine = clamp(1.0 - smoothstep(0.0, graphLineWidth, abs(uv.y - expOutput)), 0.0, 1.0);
          col = col + vec3<f32>(graphLine);
        }

        return vec4<f32>(col, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
