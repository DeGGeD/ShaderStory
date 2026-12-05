/* ============================================================================
   Length.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Func_Length.shader from the chapter:
     col = saturate(length(positionOS + dir) - 1)   grayscale
   The URP shader runs on a mesh in object space, so the grid is remapped onto
   a unit sphere here and the demo uses an orbit camera. Properties mirror the
   URP block: _Dir_X/_Dir_Y/_Dir_Z. Default Dir_X is offset from Unity's 0
   because on a unit sphere dir = 0 makes length(p) exactly 1 and the output
   uniformly black; the offset shows the iso-contour blob immediately.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Length',
  subtitle: 'saturate(length(position + dir) - 1): iso-contours of a vector length field.',

  properties: [
    { id: 'dirX', label: 'Dir X', type: 'slider', min: -1.0, max: 1.0, step: 0.05, default: -0.8 },
    { id: 'dirY', label: 'Dir Y', type: 'slider', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
    { id: 'dirZ', label: 'Dir Z', type: 'slider', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  ],

  shaders: {

    /* The grid is remapped onto a sphere so length() sees real object-space
       positions, exactly like the URP shader on a mesh. */
    vertex: `
      fn vertexMain(position: vec3<f32>, normal: vec3<f32>, uv: vec2<f32>) -> VertexOut {
        let theta = uv.x * 6.28318530718;
        let phi = uv.y * 3.14159265359;
        let p = vec3<f32>(sin(phi) * cos(theta), cos(phi), sin(phi) * sin(theta));

        var out: VertexOut;
        out.worldPos = p;
        out.normalWS = normalize(p);
        out.uv = uv;
        out.position = camera.viewProj * vec4<f32>(p, 1.0);
        return out;
      }
    `,

    fragment: `
      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        let dir = vec3<f32>(uniforms.dirX, uniforms.dirY, uniforms.dirZ);
        let col = clamp(length(worldPos + dir) - 1.0, 0.0, 1.0);
        return vec4<f32>(col, col, col, 1.0);
      }
    `,
  },

  geometry: { width: 2, depth: 2, segments: 96 },
});
