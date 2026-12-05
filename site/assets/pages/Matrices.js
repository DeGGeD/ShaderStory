/* ============================================================================
   Matrices.js - page-specific config for the interactive TRS demo (2D).
   Part of Shader Story, an open educational shader library by
   Decompiled Art (https://github.com/DeGGeD/ShaderStory),
   licensed under CC BY-NC 4.0.
   Backend (shared, common): ../canvas2d-demo.js

   This file is the ONLY page-specific part of the demo:
     - the 2D transform math (the "shader" - the TRS matrix)
     - the property definitions (drives the panel)

   The math mirrors the URP code on the page:
     - translation lives in the last column, scale on the diagonal
     - rotation mixes the axes off-diagonal
     - the six composition orders (TRS, TSR, RTS, RST, STR, SRT) applied
       right-to-left
   ============================================================================ */
createCanvas2DDemo({
  root: '#matrices-demo',

  geometry: 'square',
  geometryOptions: { size: 1.4 },

  scene: { grid: true, axes: true, ghost: true, readout: true },

  title: 'TRS transform explorer',
  subtitle: 'Same object, same values, six orders.',

  properties: [
    { id: 'translateX', label: 'Translate X', type: 'slider', min: -3, max: 3, step: 0.01, default: 0 },
    { id: 'translateY', label: 'Translate Y', type: 'slider', min: -3, max: 3, step: 0.01, default: 0 },

    { id: 'scaleX', label: 'Scale X', type: 'slider', min: 0.1, max: 3, step: 0.01, default: 1, suffix: '×' },
    { id: 'scaleY', label: 'Scale Y', type: 'slider', min: 0.1, max: 3, step: 0.01, default: 1, suffix: '×' },

    { id: 'rotation', label: 'Rotation', type: 'slider', min: 0, max: 360, step: 1, default: 30, suffix: '°' },

    { id: 'order', label: 'Transform order', type: 'select',
      options: ['TRS', 'TSR', 'RTS', 'RST', 'STR', 'SRT'], default: 0 },

    { id: 'animate', label: 'Animate rotation', type: 'checkbox', default: true },
  ],

  animate: { property: 'rotation', toggle: 'animate', degreesPerSecond: 30 },

  drag: { translate: ['translateX', 'translateY'] },

  /* The 2D TRS matrix, mirroring the URP code on the page.
     x' = a*x + c*y + e
     y' = b*x + d*y + f
     One model matrix is built per order and used for the object + readout. */
  transform: (values) => {
    const rad = (values.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    // The translation lives in the last column of the matrix.
    const T = { a: 1, b: 0, c: 0, d: 1, e: values.translateX, f: values.translateY };
    // The scale factors sit on the diagonal, one per axis.
    const S = { a: values.scaleX, b: 0, c: 0, d: values.scaleY, e: 0, f: 0 };
    // Rotation mixes the axes through the off-diagonal terms of the matrix.
    const R = { a: cos, b: sin, c: -sin, d: cos, e: 0, f: 0 };

    // Matrix multiply: result = A * B (B applies first).
    const mul = (A, B) => ({
      a: A.a * B.a + A.c * B.b,
      b: A.b * B.a + A.d * B.b,
      c: A.a * B.c + A.c * B.d,
      d: A.b * B.c + A.d * B.d,
      e: A.a * B.e + A.c * B.f + A.e,
      f: A.b * B.e + A.d * B.f + A.f,
    });

    // Order matters: T * R * S executes S, then R, then T.
    switch (values.order) {
      case 1: return mul(mul(T, S), R);   // TSR
      case 2: return mul(mul(R, T), S);   // RTS
      case 3: return mul(mul(R, S), T);   // RST
      case 4: return mul(mul(S, T), R);   // STR
      case 5: return mul(mul(S, R), T);   // SRT
      default: return mul(mul(T, R), S);  // TRS - the intended order
    }
  },
});
