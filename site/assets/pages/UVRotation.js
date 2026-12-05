/* ============================================================================
   UVRotation.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Textures_Basics_UVRotation.shader:
     angle = manual _Angle, or frac(_Time.y * _Speed) * 6.2832 in spin mode
     d = uv - pivot;  out = pivot + (dot(c,s,d), dot(-s,c,d))
     tex = SAMPLE_TEXTURE2D(_MainTex, out)
   The sampled texture is generated procedurally on the page (an asymmetric
   quadrant tile with corner markers) so the rotation is unmistakable. The
   URP "Mode" enum maps to a Spin checkbox; _BaseColor stays white.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'UV Rotation',
  subtitle: 'A 2D rotation around the UV center, written as two dot products. Spin mode derives the angle from wrapped time.',

  view: 'flat',

  properties: [
    { id: 'angle', label: 'Angle (radians)', type: 'slider', min: 0.0, max: 6.2832, step: 0.01, default: 0.0 },
    { id: 'spin', label: 'Spin (time-driven)', type: 'checkbox', default: false },
    { id: 'speed', label: 'Spin Speed', type: 'slider', min: 0.0, max: 4.0, step: 0.05, default: 1.0 },
  ],

  textures: [
    {
      id: 'mainTex',
      size: 256,
      wrap: 'repeat',
      filter: 'linear',
      // Asymmetric quadrant tile: four distinct colors plus corner markers,
      // so any rotation angle is readable at a glance.
      generate(u, v) {
        const b = 0.06;
        const nearLeft = u < b, nearRight = u > 1 - b;
        const nearBottom = v < b, nearTop = v > 1 - b;
        if (nearLeft && nearBottom) return [0.98, 0.85, 0.35, 1]; // yellow corner marker
        if (nearLeft && nearTop) return [0.25, 0.84, 0.45, 1];   // green corner marker
        if (nearRight && nearBottom) return [0.95, 0.45, 0.30, 1];// red corner marker
        if (nearRight && nearTop) return [0.30, 0.45, 0.90, 1];  // blue corner marker
        const right = u > 0.5, top = v > 0.5;
        if (!right && !top) return [0.08, 0.12, 0.18, 1];
        if (right && !top) return [0.14, 0.24, 0.38, 1];
        if (!right && top) return [0.10, 0.34, 0.28, 1];
        return [0.18, 0.42, 0.55, 1];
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
      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        // Spin mode derives the angle from wrapped time; manual mode reads
        // the slider directly.
        var angle: f32;
        if (uniforms.spin > 0.5) {
          angle = fract(uniforms.time * uniforms.speed) * 6.2832;
        } else {
          angle = uniforms.angle;
        }

        // Pivot at the UV center: everything rotates around this point.
        let pivot = vec2<f32>(0.5);
        let d = uv - pivot;                       // step 1: recentre

        // Step 2: the standard 2D rotation, written as two dots so no matrix
        // constructor is needed. c and s are shared by both rows.
        let c = cos(angle);
        let s = sin(angle);
        let rot = pivot + vec2<f32>(dot(vec2<f32>(c, s), d), dot(vec2<f32>(-s, c), d));

        // Step 3: the pivot was added back, so the rotation center holds.
        let tex = textureSample(tex_mainTex, samp_mainTex, rot);
        return vec4<f32>(tex.rgb, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
