/* ============================================================================
   Whirl.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Patterns_Whirl.shader:
     angle = atan2(centered.y, centered.x); radius = length(centered)
     whirl = Density * angle + Twist * radius * 6.2831
     mask = step(0.5, frac(whirl / 3.14159))
     col = lerp(Tint_01, Tint_02, mask)
   The URP tints (white / black) are frozen as constants to keep the panel
   at the two math knobs: Density and Twist.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Whirl',
  subtitle: 'atan2 angle plus a radius term feeds frac + step, producing spiral wedges. Same math as the URP shader.',

  view: 'flat',

  properties: [
    { id: 'density', label: 'Whirl Density', type: 'slider', min: 1.0, max: 30.0, step: 0.5, default: 10.0 },
    { id: 'twist', label: 'Whirl Twist', type: 'slider', min: 0.0, max: 10.0, step: 0.1, default: 5.0 },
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
        let centered = uv - vec2<f32>(0.5);
        let angle = atan2(centered.y, centered.x);
        let radius = length(centered);

        let whirlCoords = uniforms.density * angle + uniforms.twist * radius * 6.2831;
        let maskWhirl = step(0.5, fract(whirlCoords / 3.14159));

        let col = mix(tintA, tintB, vec3<f32>(maskWhirl));
        return vec4<f32>(col, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
