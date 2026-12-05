/* ============================================================================
   SineWaveOffset.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   This file is the ONLY page-specific part of the demo:
     - the shader representation (WGSL, via the shared contract)
     - the property definitions (drives the panel + uniform buffer)

   Shaders use the contract provided by the backend:
     - `uniforms.<id>` for each property, plus `uniforms.time` (seconds)
     - `camera.viewProj` (mat4x4<f32>) and `camera.eye` (vec3<f32>)
     - `VertexOut` struct (backend-defined) - do NOT redefine it
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',

  title: 'Sine wave offset',
  subtitle: 'The same pattern, live: amplitude, frequency, speed, direction and phase are all knobs.',

  properties: [
    { id: 'amplitude', label: 'Amplitude', type: 'slider', min: 0.0, max: 1.0, step: 0.01, default: 0.2 },
    { id: 'frequency', label: 'Frequency', type: 'slider', min: 0.0, max: 10.0, step: 0.05, default: 2.0 },
    { id: 'speed', label: 'Speed', type: 'slider', min: -10.0, max: 10.0, step: 0.1, default: 1.0 },
    { id: 'phaseOffset', label: 'Phase Offset', type: 'slider', min: -6.2832, max: 6.2832, step: 0.05, default: 0.0 },
    { id: 'waveDirX', label: 'Wave Direction X', type: 'slider', min: -1.0, max: 1.0, step: 0.05, default: 1.0 },
    { id: 'waveDirZ', label: 'Wave Direction Z', type: 'slider', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
    { id: 'reconstruct', label: 'Reconstruct Normals', type: 'checkbox', default: false },
    { id: 'normalEpsilon', label: 'Normal Epsilon', type: 'slider', min: 0.001, max: 0.25, step: 0.001, default: 0.05 },
  ],

  shaders: {
    /* The pattern, mirroring the URP shader on the page:
       - position spreads the wave across the surface
       - time advances it (wrapped to stay numerically stable)
       - amplitude / frequency / direction / phase are the live knobs
       - reconstruct normals toggles the bind-pose (mismatched) normal */
    vertex: `
      fn safeNormalizeXZ(v: vec2<f32>) -> vec2<f32> {
        let len = length(v);
        if (len < 1e-6) { return vec2<f32>(1.0, 0.0); }
        return v / len;
      }

      fn displacedPosition(base: vec3<f32>) -> vec3<f32> {
        let dir = safeNormalizeXZ(vec2<f32>(uniforms.waveDirX, uniforms.waveDirZ));
        let phase = dot(base.xz, dir) * uniforms.frequency
                  + fract(uniforms.time * uniforms.speed / 6.28318530718) * 6.28318530718
                  + uniforms.phaseOffset;
        var out = base;
        out.y += sin(phase) * uniforms.amplitude;
        return out;
      }

      // The normal is rebuilt from finite differences of displaced neighbors.
      fn reconstructNormal(base: vec3<f32>, eps: f32) -> vec3<f32> {
        let p = displacedPosition(base);
        let px = displacedPosition(base + vec3<f32>(eps, 0.0, 0.0));
        let pz = displacedPosition(base + vec3<f32>(0.0, 0.0, eps));
        return normalize(cross(pz - p, px - p));
      }

      fn vertexMain(position: vec3<f32>, normal: vec3<f32>, uv: vec2<f32>) -> VertexOut {
        let displaced = displacedPosition(position);

        var normalWS: vec3<f32>;
        if (uniforms.reconstruct > 0.5) {
          normalWS = reconstructNormal(position, max(uniforms.normalEpsilon, 0.0001));
        } else {
          // Intentionally the original mesh normal: this is what makes the
          // shading mismatch visible, and the thing the toggle fixes.
          normalWS = normal;
        }

        var out: VertexOut;
        out.worldPos = displaced;
        out.normalWS = normalize(normalWS);
        out.uv = uv;
        out.position = camera.viewProj * vec4<f32>(displaced, 1.0);
        return out;
      }
    `,

    /* Simple diffuse + specular shading, mirroring the page Frag:
       base color, ambient, NdotL diffuse, Blinn-Phong specular. */
    fragment: `
      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        // Mirrors the URP fragment on the page: same lighting model and
        // the same default constants (ambient 0.2, spec power 20, intensity 1.5).
        let n = normalize(normalWS);
        let lightDir = normalize(vec3<f32>(0.35, 0.85, 0.45));
        let viewDir = normalize(camera.eye - worldPos);
        let halfDir = normalize(lightDir + viewDir);

        let baseColor = vec3<f32>(0.18, 0.42, 0.65);
        let ambientStrength = 0.2;
        let specPower = 20.0;
        let specIntensity = 1.5;

        let ndotl = max(dot(n, lightDir), 0.0);
        let ndotspec = max(dot(n, halfDir), 0.0);

        let diffuse = baseColor * ndotl;
        let ambient = baseColor * ambientStrength;
        let spec = ((specPower + 2.0) * 0.125)
                 * pow(max(ndotspec, 0.0001), specPower)
                 * specIntensity * ndotl;

        return vec4<f32>(diffuse + ambient + vec3<f32>(spec), 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 96 },
});
