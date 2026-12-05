/* ============================================================================
   Line.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Patterns_Line.shader:
     uvs = abs(uv + (-Offset_X, 0)) - (Line_Width, 1.0)
     mask = 1.0 - uvs / fwidth(uvs)
     col = saturate(min(mask.x, mask.y))    (grayscale line mask)
   Offset_X shifts the vertical line horizontally; Line_Width uses the URP
   Range(0, 0.5). The y term subtracts a constant 1.0 so only the vertical
   line falls inside the fwidth band, exactly like in Unity.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Line',
  subtitle: 'abs() + fwidth() draws a constant-width line, shifted by Offset X. Same math as the URP shader.',

  view: 'flat',

  properties: [
    { id: 'offsetX', label: 'Offset X', type: 'slider', min: -1.0, max: 1.0, step: 0.01, default: 0.5 },
    { id: 'lineWidth', label: 'Line Width', type: 'slider', min: 0.0, max: 0.5, step: 0.01, default: 0.2 },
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
        // Shift the vertical line by Offset_X, then measure distance to the
        // frame and widen it by Line Width.
        let uvs = abs(uv + vec2<f32>(-uniforms.offsetX, 0.0)) - vec2<f32>(uniforms.lineWidth, 1.0);

        // The fwidth() call keeps the line a constant width on screen.
        let mask = vec2<f32>(1.0) - uvs / fwidth(uvs);

        let col = clamp(min(mask.x, mask.y), 0.0, 1.0);
        return vec4<f32>(col, col, col, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
