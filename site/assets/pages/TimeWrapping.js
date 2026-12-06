/* ============================================================================
   TimeWrapping.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of the TimeWrapping vertex and fragment stages. The checkbox
   switches the sine argument between raw unbounded time and a wrapped 0..1
   phase, which is the whole lesson of the page: both agree at first and only
   diverge once the clock grows large enough for float precision to bite.
   The height mask and the phase offset stay at their URP defaults as fixed
   constants, so the panel keeps the four knobs that shape the motion.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Time Wrapping',
  subtitle: 'One traveling wave, two time sources. Toggle between raw time and a wrapped phase and compare.',

  properties: [
    { id: 'timeMode', label: 'Wrapped Phase', type: 'checkbox', default: true },
    { id: 'speed', label: 'Cycles Per Second', type: 'slider', min: 0.1, max: 5.0, step: 0.1, default: 1.0 },
    { id: 'amplitude', label: 'Amplitude', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 0.25 },
    { id: 'frequency', label: 'Spatial Frequency', type: 'slider', min: 0.0, max: 10.0, step: 0.1, default: 1.0 },
  ],

  shaders: {

    /* The URP picks the time source with a step on the enum property and then
       adds the per-vertex spatial phase, so the mesh forms a traveling wave
       along X while the whole surface lifts along the motion axis. */
    vertex: `
      const TWO_PI: f32 = 6.28318530718;

      fn vertexMain(position: vec3<f32>, normal: vec3<f32>, uv: vec2<f32>) -> VertexOut {
        // The two time sources the page compares: raw grows without bound,
        // wrapped stays inside one cycle no matter how long the session runs.
        let directAngle = uniforms.time * uniforms.speed * TWO_PI;
        let wrappedAngle = fract(uniforms.time * uniforms.speed) * TWO_PI;
        let mode = step(0.5, uniforms.timeMode);

        let spatialPhase = position.x * uniforms.frequency;
        let angle = mix(directAngle, wrappedAngle, mode) + spatialPhase;

        var displaced = position;
        displaced.y += sin(angle) * uniforms.amplitude;

        var out: VertexOut;
        out.worldPos = displaced;
        out.normalWS = normal;
        out.uv = uv;
        out.position = camera.viewProj * vec4<f32>(displaced, 1.0);
        return out;
      }
    `,

    /* Same diffuse ramp as the PhaseOffset page: ambient plus a clamped NdotL
       against a fixed light direction, with the base color held constant. */
    fragment: `
      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        let n = normalize(normalWS);
        let ndl = max(dot(n, normalize(vec3<f32>(0.35, 0.8, 0.2))), 0.0);
        let lit = 0.25 + 0.75 * ndl;
        let baseColor = vec3<f32>(0.8, 0.9, 1.0);
        return vec4<f32>(baseColor * lit, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 96 },
});