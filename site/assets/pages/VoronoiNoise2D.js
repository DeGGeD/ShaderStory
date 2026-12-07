/* ============================================================================
   VoronoiNoise2D.js - page-specific config for the interactive demo.
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../webgpu-demo.js

   Faithful port of S_Patterns_Noise_Voronoi_2D.shader. The shader measures
   the distance to the nearest jittered seed and draws a border where the
   distance field crosses a thin band. Cell width and the size variation stay
   at their URP defaults as fixed constants, because the panel keeps four
   knobs and both of those only fine-tune the border look.
   ============================================================================ */
createWebGPUDemo({
  root: '#wgpu-demo',
  title: 'Voronoi Noise 2D',
  subtitle: 'Space splits into cells owned by jittered seed points; the border band follows the cell edges.',

  view: 'flat',

  properties: [
    { id: 'cellSize', label: 'Cell Size', type: 'slider', min: 0.01, max: 2.0, step: 0.01, default: 1.0 },
    { id: 'animSpeed', label: 'Anim Speed', type: 'slider', min: 0.0, max: 5.0, step: 0.1, default: 0.25 },
    { id: 'borderColor', label: 'Border Color', type: 'color', default: '#000000' },
    { id: 'cellColor', label: 'Cell Color', type: 'color', default: '#ffffff' },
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
      const CELL_WIDTH: f32 = 1.0;
      const CELL_SIZE_VARIATION: f32 = 0.3;
      const TWO_PI: f32 = 6.28318530718;

      fn random2d1d(uv: vec2<f32>) -> f32 {
        return fract(sin(dot(uv, vec2<f32>(127.1, 311.7))) * 43758.5453);
      }

      fn random2d2d(uv: vec2<f32>) -> vec2<f32> {
        let nx = fract(sin(dot(uv, vec2<f32>(127.1, 311.7))) * 43758.5453);
        let ny = fract(sin(dot(uv, vec2<f32>(269.5, 183.3))) * 43758.5453);
        return vec2<f32>(nx, ny);
      }

      // With motion on, each seed wobbles on its own sine and the cell size
      // breathes with time; with motion off the seed sits at its base offset.
      fn cellPosition(cell: vec2<f32>, t: f32, animated: bool) -> vec2<f32> {
        let baseOffset = random2d2d(cell);
        if (!animated) {
          return cell + baseOffset;
        }
        let cellRandom = random2d1d(cell);
        let animatedOffset = vec2<f32>(
          sin(t + cellRandom * TWO_PI) * 0.3,
          cos(t * 0.7 + cellRandom * TWO_PI) * 0.3
        );
        let sizeVariation = 1.0 + sin(t * 0.5 + cellRandom * TWO_PI) * CELL_SIZE_VARIATION;
        return cell + (baseOffset + animatedOffset) * sizeVariation;
      }

      // Returns the distance to the closest seed, a per-cell random and the
      // edge distance, mirroring the three values the URP shader packs.
      fn voronoiNoise(value: vec2<f32>, t: f32, animated: bool) -> vec3<f32> {
        let baseCell = floor(value);
        var minDistToCell = 10.0;
        var toClosestCell = vec2<f32>(0.0);
        var closestCell = vec2<f32>(0.0);

        for (var y1: i32 = -1; y1 <= 1; y1 = y1 + 1) {
          for (var x1: i32 = -1; x1 <= 1; x1 = x1 + 1) {
            let cell = baseCell + vec2<f32>(f32(x1), f32(y1));
            let cellPos = cellPosition(cell, t, animated);
            let toCell = cellPos - value;
            let dist = length(toCell) * CELL_WIDTH;
            if (dist < minDistToCell) {
              minDistToCell = dist;
              toClosestCell = toCell;
              closestCell = cell;
            }
          }
        }

        var minEdgeDist = 10.0;
        for (var y2: i32 = -1; y2 <= 1; y2 = y2 + 1) {
          for (var x2: i32 = -1; x2 <= 1; x2 = x2 + 1) {
            let cell = baseCell + vec2<f32>(f32(x2), f32(y2));
            let cellPos = cellPosition(cell, t, animated);
            let toCell = cellPos - value;
            let same = abs(cell - closestCell);
            if (same.x > 0.001 || same.y > 0.001) {
              let toCenter = 0.5 * (toClosestCell + toCell);
              let diff = normalize(toCell - toClosestCell);
              let edgeDist = dot(toCenter, diff) * CELL_WIDTH;
              minEdgeDist = min(minEdgeDist, edgeDist);
            }
          }
        }

        return vec3<f32>(minDistToCell, random2d1d(closestCell), minEdgeDist);
      }

      fn fragmentMain(worldPos: vec3<f32>, normalWS: vec3<f32>, uv: vec2<f32>) -> vec4<f32> {
        let pos = uv / max(uniforms.cellSize, 0.01);

        var t = 0.0;
        if (uniforms.animSpeed > 0.0) {
          let raw = uniforms.time * uniforms.animSpeed;
          t = raw - 120.0 * floor(raw / 120.0);
        }

        let noise = voronoiNoise(pos, t, uniforms.animSpeed > 0.0);

        // The border band width follows the pixel footprint so edges stay one
        // pixel wide at any zoom, exactly like the derivative term in the URP.
        let valueChange = length(fwidth(pos)) * 0.5;
        let isBorder = 1.0 - smoothstep(0.05 - valueChange, 0.05 + valueChange, noise.z);

        let cellColor = vec3<f32>(uniforms.cellColorR, uniforms.cellColorG, uniforms.cellColorB);
        let borderColor = vec3<f32>(uniforms.borderColorR, uniforms.borderColorG, uniforms.borderColorB);
        let col = mix(cellColor, borderColor, vec3<f32>(isBorder));
        return vec4<f32>(col, 1.0);
      }
    `,
  },

  geometry: { width: 4, depth: 4, segments: 8 },
});