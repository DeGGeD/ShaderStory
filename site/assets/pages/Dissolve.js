/* ============================================================================
   Dissolve.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Textures_Time_Dissolve.shader:
     progress = manual _Progress, or frac(_Time.y / _Duration) in auto mode
     mask = SAMPLE(_NoiseTex, uv).r
     alive = smoothstep(progress, progress + 0.001, mask)
     edge = smoothstep(progress - _EdgeWidth, progress, mask) * (1 - alive)
     color = base * alive + _EdgeColor.rgb * edge * _EdgeGlow
   Both textures are generated procedurally on the page (a tile texture and
   a smooth value-noise FBM mask) so the dissolve reads without any assets.
   _EdgeColor stays the URP default orange; auto mode uses a fixed 6 second
   cycle, matching the URP default _Duration.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Dissolve',
  subtitle: 'Each texel of the noise mask is a threshold: pixels below the progress are gone, the frontier glows. Same math as the URP shader.',

  view: 'flat',

  properties: [
    { id: 'autoMode', label: 'Auto (time-driven)', type: 'checkbox', default: true },
    { id: 'progress', label: 'Progress', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 0.55 },
    { id: 'edgeWidth', label: 'Edge Width', type: 'slider', min: 0.0, max: 0.2, step: 0.005, default: 0.06 },
    { id: 'edgeGlow', label: 'Edge Glow', type: 'slider', min: 0.0, max: 3.0, step: 0.05, default: 1.5 },
  ],

  textures: [
    {
      id: 'mainTex',
      size: 256,
      wrap: 'repeat',
      filter: 'linear',
      // The texture being dissolved is a tinted tile grid built on the page.
      generate(u, v) {
        const g = 0.05;
        const fu = (u * 4) % 1, fv = (v * 4) % 1;
        const line = (fu < g || fv < g) ? 0.25 : 0.0;
        const cell = ((Math.floor(u * 4) + Math.floor(v * 4)) % 2) * 0.10;
        return [0.10 + line + cell, 0.30 + line + cell, 0.45 + line + cell, 1];
      },
    },
    {
      id: 'noiseTex',
      size: 256,
      wrap: 'repeat',
      filter: 'linear',
      // Smooth value-noise FBM threshold map: 4 octaves of bilinearly
      // interpolated lattice noise, the classic dissolve mask.
      generate(u, v) {
        const hash = (x, y) => {
          let n = x * 374761393 + y * 668265263;
          n = (n ^ (n >> 13)) * 1274126177;
          return ((n ^ (n >> 16)) >>> 0) / 4294967295;
        };
        const smoothT = (t) => t * t * (3 - 2 * t);
        const valueNoise = (x, y, freq) => {
          const fx = x * freq, fy = y * freq;
          const ix = Math.floor(fx), iy = Math.floor(fy);
          const tx = smoothT(fx - ix), ty = smoothT(fy - iy);
          const a = hash(ix, iy), b = hash(ix + 1, iy);
          const c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
          return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
        };
        let n = 0, amp = 0.5, freq = 4, total = 0;
        for (let o = 0; o < 4; o++) {
          n += valueNoise(u, v, freq) * amp;
          total += amp;
          amp *= 0.5;
          freq *= 2;
        }
        const value = n / total;
        return [value, value, value, 1];
      },
    },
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
      // This constant freezes the URP _EdgeColor default for the panel.
      const edgeColor = vec3<f32>(1.0, 0.45, 0.12);

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        // Auto mode wraps time into a bounded 0..1 phase (6 s cycle, matching
        // the URP default duration); manual mode reads the slider.
        var progress: f32;
        if (uniforms.autoMode > 0.5) {
          progress = fract(uniforms.time / 6.0);
        } else {
          progress = uniforms.progress;
        }

        // Each pixel's threshold from the noise map. Pixels below the current
        // progress are gone; smoothstep with a tiny edge gives an almost hard
        // cut without aliasing.
        let mask = textureSample(tex_noiseTex, samp_noiseTex, uv).r;
        let alive = smoothstep(progress, progress + 0.001, mask);

        // The frontier band: thresholds just above the cutoff, and only where
        // the pixel is still alive.
        let edge = smoothstep(progress - uniforms.edgeWidth, progress, mask) * (1.0 - alive);

        let base = textureSample(tex_mainTex, samp_mainTex, uv).rgb;
        // Alive pixels show the texture; frontier pixels add the glow.
        let color = base * alive + edgeColor * edge * uniforms.edgeGlow;

        return vec4<f32>(color, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
