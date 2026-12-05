/* ============================================================================
   Square.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Patterns_Square.shader:
     uvs = abs(uv * 2.0 - 1.0) - EdgeLength
     uvs = 1.0 - uvs / fwidth(uvs)
     col = saturate(min(uvs.x, uvs.y))      (grayscale frame mask)
   One knob, exactly like the URP Properties block.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Square',
  subtitle: 'abs(uv * 2 - 1) measures distance from the frame, fwidth() keeps the border one pixel wide. Same math as the URP shader.',

  view: 'flat',

  properties: [
    { id: 'edgeLength', label: 'Edge Length', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 0.5 },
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
        // This measures the distance from the square frame, shifted by EdgeLength.
        var uvs = abs((uv * 2.0) - vec2<f32>(1.0)) - vec2<f32>(uniforms.edgeLength);

        // The fwidth() call keeps the border a constant width on screen.
        uvs = vec2<f32>(1.0) - uvs / fwidth(uvs);

        let col = clamp(min(uvs.x, uvs.y), 0.0, 1.0);
        return vec4<f32>(col, col, col, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
