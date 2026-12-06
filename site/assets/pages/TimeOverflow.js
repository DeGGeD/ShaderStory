/* ============================================================================
   TimeOverflow.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Textures_Time_TimeOverflow.shader. The red line on top
   runs on raw unbounded time and the green line below runs on a wrapped
   phase. The simulated session slider ages the clock so the precision loss
   shows up inside a single visit instead of after a long play session.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Time Overflow',
  subtitle: 'Raw time on top, wrapped phase below. Age the clock and watch the raw line lose its smoothness.',

  view: 'flat',

  properties: [
    { id: 'speed', label: 'Cycles Per Second', type: 'slider', min: 0.1, max: 4.0, step: 0.1, default: 1.0 },
    { id: 'wavelengths', label: 'Wavelengths Across', type: 'slider', min: 1.0, max: 10.0, step: 1.0, default: 5.0 },
    { id: 'amp', label: 'Wave Height', type: 'slider', min: 0.02, max: 0.3, step: 0.01, default: 0.18 },
    { id: 'sessionOffset', label: 'Simulated Session (s)', type: 'slider', min: 0.0, max: 200000.0, step: 100.0, default: 0.0 },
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
      const TWO_PI: f32 = 6.28318530718;

      // Draws one wave as a bright band: full brightness on the curve and a
      // thin falloff around it, the same LineWave shape as the URP fragment.
      fn lineWave(uv: vec2<f32>, centerY: f32, amp: f32, wave: f32) -> f32 {
        let y = centerY - amp * wave;
        return 1.0 - smoothstep(0.0, 0.015, abs(uv.y - y));
      }

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        // The aged clock: the offset simulates a long session so the float
        // precision loss appears now instead of after hours of play.
        let t = uniforms.time + uniforms.sessionOffset;

        // Raw path: the sine argument grows without bound, so its float steps
        // get coarser as t climbs and the wave eventually stutters.
        let waveRaw = sin((uv.x * uniforms.wavelengths - t * uniforms.speed) * TWO_PI);

        // Wrapped path: frac keeps a bounded 0..1 phase, so whole extra turns
        // of the sine cost nothing and the argument stays small forever.
        let phase = fract(t * uniforms.speed);
        let waveWrap = sin((uv.x * uniforms.wavelengths - phase) * TWO_PI);

        let raw = lineWave(uv, 0.72, uniforms.amp, waveRaw);
        let wrap = lineWave(uv, 0.28, uniforms.amp, waveWrap);

        // Fixed display colors keep the two lines distinguishable whatever the
        // page theme does, matching the URP fragment stage.
        let color = vec3<f32>(0.95, 0.30, 0.45) * raw + vec3<f32>(0.20, 0.83, 0.59) * wrap;
        return vec4<f32>(color, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});