/* ============================================================================
   Distance.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Func_Distance.shader from the chapter:
     col = pow(1 - saturate(distance(pos, positionWS)), contrast)  grayscale
   The URP shader runs on a mesh in world space, so the grid is remapped onto
   a sphere here and the demo uses an orbit camera. Panel keeps Pos X/Y and
   Contrast; _Pos_Z (0.75) is frozen as a constant to keep the panel compact.
   The math mirrors the URP shader exactly.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Distance',
  subtitle: 'World-space distance to a point, shaped by pow(). Drag the center and the contrast.',

  properties: [
    { id: 'posX', label: 'Pos X', type: 'slider', min: -2.0, max: 2.0, step: 0.05, default: 0.0 },
    { id: 'posY', label: 'Pos Y', type: 'slider', min: -2.0, max: 2.0, step: 0.05, default: 0.0 },
    { id: 'contrast', label: 'Contrast', type: 'slider', min: 0.01, max: 8.0, step: 0.01, default: 1.0 },
  ],

  shaders: {

    /* The grid is remapped onto a sphere so distance() sees real world-space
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
      // The tint constants are frozen here; URP exposes them as properties.
      const posZ = 0.75;

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        let pos = vec3<f32>(uniforms.posX, uniforms.posY, posZ);
        let col = pow(1.0 - clamp(distance(pos, worldPos), 0.0, 1.0), uniforms.contrast);
        return vec4<f32>(col, col, col, 1.0);
      }
    `,
  },

  geometry: { width: 2, depth: 2, segments: 96 },
});
