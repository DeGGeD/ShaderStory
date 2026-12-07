/* ============================================================================
   HexGrid.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Patterns_HexGrid.shader. The URP keeps a resolution
   property so the hexagons stay regular on any quad aspect; here the 640 by
   480 ratio is a fixed constant, because the canvas aspect is not a material
   property on the web. Both tints and the line width remain live knobs.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Hex Grid',
  subtitle: 'Offset rows by half a cell, fold with abs(frac(uv) - 0.5) and threshold to get hexagon borders.',

  view: 'flat',

  properties: [
    { id: 'tint01', label: 'Tint 01', type: 'color', default: '#ffffff' },
    { id: 'tint02', label: 'Tint 02', type: 'color', default: '#101823' },
    { id: 'lineWidth', label: 'Line Width', type: 'slider', min: 0.01, max: 0.5, step: 0.01, default: 0.05 },
  ],

  shaders: {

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
      const RESOLUTION_ASPECT: f32 = 640.0 / 480.0;
      const PI: f32 = 3.14159265359;

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        // Centre the uv, correct the aspect, then scale so five hexagon rows
        // fit across the surface, exactly like the URP fragment stage.
        var centered = uv - vec2<f32>(0.5);
        centered = centered * vec2<f32>(RESOLUTION_ASPECT, 1.0);
        centered = centered * 5.0;
        centered.x = centered.x / sin(PI / 3.0);
        centered.y = centered.y + floor(centered.x) / 2.0;
        centered = abs(fract(centered) - 0.5);

        // The step compares the folded distance against the line width, which
        // is what turns the field into solid cells with thin borders.
        let mask = step(uniforms.lineWidth, abs(1.0 - max(centered.x * 1.5 + centered.y, centered.y * 2.0)));

        let tintA = vec3<f32>(uniforms.tint01R, uniforms.tint01G, uniforms.tint01B);
        let tintB = vec3<f32>(uniforms.tint02R, uniforms.tint02G, uniforms.tint02B);
        let col = mix(tintA, tintB, vec3<f32>(mask));
        return vec4<f32>(col, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});