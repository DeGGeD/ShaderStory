/* ============================================================================
   Circle.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Patterns_Circle.shader:
     shape = 1.0 - distance(uv, 0.5)
     col = smoothstep(Edge_In_Out.x, Edge_In_Out.y, shape)   (grayscale)
   The URP _Edge_In_Out vector defaults to (0, 0), a degenerate smoothstep;
   the panel ships readable defaults (0.2 / 0.4) inside the same 0..1 range
   so both edges stay interactive.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Circle',
  subtitle: 'A radial falloff shaped by smoothstep(edgeIn, edgeOut, shape). Same math as the URP shader.',

  view: 'flat',

  properties: [
    { id: 'edgeIn', label: 'Edge In', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 0.2 },
    { id: 'edgeOut', label: 'Edge Out', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 0.4 },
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
        let shape = 1.0 - distance(uv, vec2<f32>(0.5));

        // Hand-written smoothstep so inverted edges (edgeIn > edgeOut) behave
        // like the HLSL clamp instead of dividing by zero.
        let t = clamp((shape - uniforms.edgeIn) / max(uniforms.edgeOut - uniforms.edgeIn, 1e-4), 0.0, 1.0);
        let col = t * t * (3.0 - 2.0 * t);
        return vec4<f32>(col, col, col, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
