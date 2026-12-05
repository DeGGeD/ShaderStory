/* ============================================================================
   Abs.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Func_Abs.shader from the chapter:
     abs_output = abs(frac(uv * UVTile) - 0.5)   (or without abs)
     col = max(abs_output.x, abs_output.y)       grayscale output
   Properties mirror the URP Properties block: _UVTile, [Toggle(USE_ABS)].
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Abs',
  subtitle: 'Mirrors the tiled UV space around the center into diamonds. Toggle abs and drag the tiling.',

  view: 'flat',

  properties: [
    { id: 'uVTile', label: 'UV Tile', type: 'slider', min: 0.5, max: 10.0, step: 0.1, default: 1.0 },
    { id: 'useAbs', label: 'Use Abs', type: 'checkbox', default: false },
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
        var absOutput = fract(uv * uniforms.uVTile) - vec2<f32>(0.5);
        if (uniforms.useAbs > 0.5) {
          absOutput = abs(absOutput);
        }
        // max of the two axes, grayscale. Negative values clip to black on
        // screen exactly like they do in the Unity render target.
        let col = max(absOutput.x, absOutput.y);
        return vec4<f32>(col, col, col, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
