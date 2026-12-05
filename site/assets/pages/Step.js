/* ============================================================================
   Step.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Func_Step.shader from the chapter:
     col_step = step(_Step, uv.x)   grayscale output
   Properties mirror the URP block: _Step. Default is 0.5 instead of Unity's
   1.0 because at 1.0 the whole plane is black until the edge reaches it.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Step',
  subtitle: 'step(edge, uv.x) as a hard cutoff, same as the URP shader.',

  view: 'flat',

  properties: [
    { id: 'stepVal', label: 'Step', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 0.5 },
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
        let colStep = step(uniforms.stepVal, uv.x);
        return vec4<f32>(colStep, colStep, colStep, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
