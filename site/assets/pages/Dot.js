/* ============================================================================
   Dot.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Func_Dot.shader from the chapter:
     d = saturate(dot(normalize(normalWS), normalize(_LightDir)))
     col = lerp(_Tint_01, _Tint_02, d)
   The URP shader shades mesh normals, so the grid is remapped onto a sphere
   here and the demo uses an orbit camera. Panel keeps the light direction;
   _Tint_01 (dark blue) and _Tint_02 (white) are frozen as constants to keep
   the panel compact. The math mirrors the URP shader exactly.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Dot',
  subtitle: 'saturate(dot(normal, lightDir)) blended between two tints. Drag the light around the sphere.',

  properties: [
    { id: 'lightX', label: 'Light X', type: 'slider', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
    { id: 'lightY', label: 'Light Y', type: 'slider', min: -1.0, max: 1.0, step: 0.05, default: 1.0 },
    { id: 'lightZ', label: 'Light Z', type: 'slider', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  ],

  shaders: {

    /* The grid is remapped onto a sphere so dot() sees real surface normals,
       exactly like the URP shader on a mesh. */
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
      const tintA = vec3<f32>(0.0, 0.0, 0.2);
      const tintB = vec3<f32>(1.0);

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        let n = normalize(normalWS);
        let l = normalize(vec3<f32>(uniforms.lightX, uniforms.lightY, uniforms.lightZ));

        let d = clamp(dot(n, l), 0.0, 1.0);
        return vec4<f32>(mix(tintA, tintB, d), 1.0);
      }
    `,
  },

  geometry: { width: 2, depth: 2, segments: 96 },
});
