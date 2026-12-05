/* ============================================================================
   Smoothstep.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Func_Smoothstep.shader from the chapter:
     edge_step = smoothstep(StepEdgeStart, StepEdgeEnd, uv.x)
     col = lerp(Tint01, Tint02, edge_step)
   The smoothstep is written out by hand (t*t*(3-2t)) so reversed edges behave
   like HLSL instead of hitting WGSL's undefined case. Panel keeps the two
   edges; _Tint01/_Tint02 are frozen as constants to keep the panel compact.
   The math mirrors the URP shader exactly.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Smoothstep',
  subtitle: 'smoothstep between two edges, blended between the tints like the URP shader.',

  view: 'flat',

  properties: [
    { id: 'edgeStart', label: 'Step Edge Start', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 0.25 },
    { id: 'edgeEnd', label: 'Step Edge End', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 0.75 },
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

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        // This is the smoothstep(edgeStart, edgeEnd, x) formula, written by hand so reversed edges behave.
        let t = clamp((uv.x - uniforms.edgeStart) / max(uniforms.edgeEnd - uniforms.edgeStart, 1e-4), 0.0, 1.0);
        let edgeStep = t * t * (3.0 - 2.0 * t);

        return vec4<f32>(mix(tintA, tintB, edgeStep), 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
