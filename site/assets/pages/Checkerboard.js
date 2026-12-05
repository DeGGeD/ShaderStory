/* ============================================================================
   Checkerboard.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Patterns_Checkerboard.shader:
     uvs = uv * BoardScale                 (the URP does this in the vertex stage)
     mask_board = fmod(floor(uvs.x) + floor(uvs.y), 2.0)
     col = lerp(Tint_01, Tint_02, mask_board)
   The BoardScale multiplication is folded into the uv fed to the fragment
   stage, which is visually identical. Tints default to white / dark ink so
   the pattern reads immediately.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Checkerboard',
  subtitle: 'floor(uv * scale) then fmod(x + y, 2) picks a tint per cell. Same math as the URP shader.',

  view: 'flat',

  properties: [
    { id: 'boardScale', label: 'Board Scale', type: 'slider', min: 1.0, max: 16.0, step: 1.0, default: 2.0 },
    { id: 'tint01', label: 'Tint 01', type: 'color', default: '#ffffff' },
    { id: 'tint02', label: 'Tint 02', type: 'color', default: '#101823' },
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
        // uv * BoardScale happens in the vertex stage in Unity; same result here.
        let uvs = floor(uv * uniforms.boardScale);

        // fmod(x + y, 2.0): signed remainder, keeps the sign of the numerator.
        let s = uvs.x + uvs.y;
        let maskBoard = s - 2.0 * trunc(s / 2.0);

        let tintA = vec3<f32>(uniforms.tint01R, uniforms.tint01G, uniforms.tint01B);
        let tintB = vec3<f32>(uniforms.tint02R, uniforms.tint02G, uniforms.tint02B);
        let col = mix(tintA, tintB, vec3<f32>(maskBoard));
        return vec4<f32>(col, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
