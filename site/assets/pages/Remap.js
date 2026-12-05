/* ============================================================================
   Remap.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Func_Remap.shader from the chapter:
     col = remap(baseMap.r, MinX, MinY, MaxX, MaxY)  grayscale output
     remap(v, inMin, inMax, outMin, outMax) =
       lerp(outMin, outMax, inverseLerp(v, inMin, inMax))
   The URP shader reads the red channel of a texture; here a value running
   along X stands in for it so the remap math stays identical. No clamping,
   like Unity (out-of-range values clip on screen). Properties mirror the URP
   vector _Remap_MinX_MinY_MaxX_MaxY with its default (0, 1, 0, 1).
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Remap',
  subtitle: 'inverseLerp + lerp on a value running along X, the same remap as the URP shader.',

  view: 'flat',

  properties: [
    { id: 'inMin', label: 'Input Min (MinX)', type: 'slider', min: -2.0, max: 2.0, step: 0.05, default: 0.0 },
    { id: 'inMax', label: 'Input Max (MinY)', type: 'slider', min: -2.0, max: 2.0, step: 0.05, default: 1.0 },
    { id: 'outMin', label: 'Output Min (MaxX)', type: 'slider', min: -2.0, max: 2.0, step: 0.05, default: 0.0 },
    { id: 'outMax', label: 'Output Max (MaxY)', type: 'slider', min: -2.0, max: 2.0, step: 0.05, default: 1.0 },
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
        // Stands in for the red channel of the URP BaseMap sample.
        let inputValue = uv.x;

        // The remap uses inverseLerp + lerp, exactly as the chapter helpers do.
        let normalizedPos = (inputValue - uniforms.inMin) / max(uniforms.inMax - uniforms.inMin, 1e-4);
        let colRemap = mix(uniforms.outMin, uniforms.outMax, normalizedPos);

        return vec4<f32>(colRemap, colRemap, colRemap, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
