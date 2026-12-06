/* ============================================================================
   PhaseOffset.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of the PhaseOffset vertex and fragment stages. The URP sums
   three phase sources: a shared clock, a per-vertex spread along the motion
   axis and a constant artist offset. The per-instance stagger of the third
   level only exists where real instances do, so it stays at zero here. The
   URP ties one axis vector to both the phase dot product and the lift
   direction; on a flat web plane an up-axis dot product is constant, so this
   port reads the phase spread along X and lifts along Y, the only pairing
   that shows a traveling wave on a flat mesh.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Phase Offset',
  subtitle: 'Three phase sources sum into one wave: the clock, a per-vertex spread and a constant offset.',

  properties: [
    { id: 'speed', label: 'Speed', type: 'slider', min: 0.1, max: 5.0, step: 0.1, default: 1.2 },
    { id: 'amplitude', label: 'Amplitude', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 0.2 },
    { id: 'phaseOffset', label: 'Constant Phase Offset', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 0.0 },
    { id: 'vertexPhaseScale', label: 'Vertex Phase Scale', type: 'slider', min: 0.0, max: 10.0, step: 0.1, default: 2.0 },
  ],

  shaders: {

    /* The displacement mirrors the URP vertex stage term by term: one shared
       clock, the per-vertex spread along the pinned X axis, then the constant
       artist offset, all summed before the sine is taken. */
    vertex: `
      const TWO_PI: f32 = 6.28318530718;

      fn vertexMain(position: vec3<f32>, normal: vec3<f32>, uv: vec2<f32>) -> VertexOut {
        // One shared clock, wrapped so the sine argument stays small forever.
        let basePhase = fract(uniforms.time * uniforms.speed) * TWO_PI;

        // Per-vertex spread: the dot of the position with the motion axis,
        // which is what turns a pulse into a traveling wave along X.
        let vertexPhase = position.x * uniforms.vertexPhaseScale;
        // The lift runs along the up axis so the wave shows on a flat mesh.

        // Level one of the phase sources: the constant artist offset.
        let phase = basePhase + vertexPhase + uniforms.phaseOffset * TWO_PI;

        var displaced = position;
        displaced.y += sin(phase) * uniforms.amplitude;

        var out: VertexOut;
        out.worldPos = displaced;
        out.normalWS = normal;
        out.uv = uv;
        out.position = camera.viewProj * vec4<f32>(displaced, 1.0);
        return out;
      }
    `,

    /* Simple one light diffuse ramp, same constants as the URP fragment:
       ambient 0.25 plus 0.75 of the clamped NdotL against a fixed light. */
    fragment: `
      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        let n = normalize(normalWS);
        let ndl = max(dot(n, normalize(vec3<f32>(0.35, 0.8, 0.2))), 0.0);
        let lit = 0.25 + 0.75 * ndl;
        let baseColor = vec3<f32>(0.55, 0.9, 0.6);
        return vec4<f32>(baseColor * lit, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 96 },
});