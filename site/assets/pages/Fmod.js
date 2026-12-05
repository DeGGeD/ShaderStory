/* ============================================================================
   Fmod.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Func_Fmod.shader from the chapter:
     uv_x = uv.x + time * Speed
     mask_line = step(Line_Width, fmod(uv_x, 1.0))
     col = lerp(Tint_01, Tint_02, mask_line)
   fmod keeps the sign of the numerator (unlike fract), so negative speed
   scrolls the stripes into negative remainders and the mask goes to Tint_01,
   exactly like in Unity. Panel keeps Speed and Line Width; _Tint_01 (white)
   and _Tint_02 (black) are frozen as constants to keep the panel compact.
   The math mirrors the URP shader exactly.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Fmod',
  subtitle: 'Scrolling stripes from the signed remainder fmod(uv.x + time * speed, 1). Same math as the URP shader.',

  view: 'flat',

  properties: [
    { id: 'lineWidth', label: 'Line Width', type: 'slider', min: 0.01, max: 2.0, step: 0.01, default: 0.2 },
    { id: 'speed', label: 'Speed', type: 'slider', min: -5.0, max: 5.0, step: 0.1, default: 1.0 },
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
      const tintA = vec3<f32>(1.0);
      const tintB = vec3<f32>(0.0);

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        let uvX = uv.x + uniforms.time * uniforms.speed;

        // fmod(uvX, 1.0) = uvX - trunc(uvX): signed remainder, keeps the sign
        // of the numerator like HLSL fmod (fract would not).
        let r = uvX - trunc(uvX);
        let maskLine = step(uniforms.lineWidth, r);

        return vec4<f32>(mix(tintA, tintB, maskLine), 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
