/* ============================================================================
   Dot.js - page-specific config for the interactive demo.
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
  title: 'Dot',
  subtitle: 'Lighting from vector alignment. Drag the normal and the light.',

  view: 'flat',

  properties: [
    { id: 'normalAngle', label: 'Normal Angle', type: 'slider', min: -3.1416, max: 3.1416, step: 0.05, default: 0.0 },
    { id: 'lightAngle', label: 'Light Angle', type: 'slider', min: -2.5, max: 2.5, step: 0.05, default: 0.6 },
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

      const dark = vec3<f32>(0.051, 0.075, 0.125);
      const accent = vec3<f32>(0.247, 0.839, 0.451);


      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        // The surface fans out from the center: each point carries its own
        // normal, spread around the average normal direction. The light is a
        // fixed direction. The brightness is the dot product - how aligned
        // the local normal is with the light.
        let fan = (uv.x - 0.5) * 3.0;
        let normal = vec2<f32>(sin(uniforms.normalAngle + fan), cos(uniforms.normalAngle + fan));
        let light = vec2<f32>(sin(uniforms.lightAngle), cos(uniforms.lightAngle));
        let v = clamp(dot(normal, light), 0.0, 1.0);
        return vec4<f32>(mix(dark, accent, v), 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});
