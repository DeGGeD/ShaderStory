# Shader Story

## Lighting Models : Halftone

> **Halftone lighting** is a stylized shading technique inspired by traditional printmaking, comics, and illustration.

Instead of smooth gradients, lighting is represented using repeating pattern textures that vary in density based on light intensity. Such shading is usually layered on top of a standard lighting model (such as Blinn-Phong).
The lighting result controls where the halftone pattern appears and how strong it is.

Top usage scenarios: **comic-style visuals**, **stylized games**, and **NPR (Non-Photorealistic Rendering) pipelines**.

---

### Visual demo

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Lighting/Models/Halftone/DA_Lighting_Models_Halftone_Demo_01.gif" alt="Shader Story: Lighting Models - Halftone" title="Shader Story: Lighting Models - Halftone">
</p>

---

A complete implementation, with detailed comments, is available on [Patreon](https://www.patreon.com/posts/shader-story-148056797).

```hlsl
// Pseudo-code (Complete per-vertex and per-pixel implementations, with detailed comments, are available in the related Patreon post)


// Compute standard lighting (Blinn-Phong or similar)
lighting = ComputeLighting(N, V, L)

// Choose UVs for halftone pattern
if (patternSpace == SCREEN_SPACE)
    uv_ht = ScreenSpaceUV(position)
else
    uv_ht = ObjectUV

// Apply tiling and rotation to pattern UVs
uv_ht = RotateAndTile(uv_ht)

// Sample halftone pattern
pattern = SamplePatternTexture(uv_ht)

// Compute lighting threshold from surface orientation
lightFactor = dot(N, L)
threshold = Remap(lightFactor)

// Smooth transition for softer edges
mask = smoothstep(threshold, threshold + softness, pattern)

// Convert lit color to grayscale halftone shade
luminance = dot(litColor, LUMA_WEIGHTS)
halftoneShade = luminance * shadeMultiplier

// Blend between normal lighting and halftone shading
finalColor = lerp(litColor, halftoneShade, mask)

```

---

### Basic idea

The core idea behind halftone lighting, in four steps:

1. **Compute lighting as usual.** A regular lighting model (diffuse + specular) determines how lit each fragment is.
2. **Convert lighting into a threshold.** The angle between the surface normal and the light direction defines whether a surface is considered lit or shadowed.
3. **Compare lighting against a pattern texture.** A repeating halftone texture (e.g. dots, lines, noise) is used as a mask. Where the pattern value exceeds the lighting threshold, shading appears.
4. **Replace smooth shading with stylized tones.** Instead of continuous gradients, light and shadow emerge as patterned regions, creating a graphic, printed look.

### Halftone Lighting Equation

> C_output = lerp(C_lit, L(C_lit) × S, H)

Where:

- C_lit: surface color after standard lighting
- L(C_lit): luminance of the lit color
- S: halftone shade multiplier
- H: halftone mask derived from pattern texture and lighting threshold

The halftone mask H is defined as:

> H = smoothstep(T, T + ε, P(UV))

Where:

- P(UV): sampled halftone pattern texture
- T: lighting-based threshold
- ε: softness factor controlling edge smoothness

---

## 🔗 Related Functions

[Smoothstep](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md) • [Dot](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Dot.md) • [Lerp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Lerp.md)

---

<div class="ss-support">
  <p class="ss-support__title">Support Shader Story</p>
  <p class="ss-support__text">If this article helped you, support the project on Patreon: the <strong>Decompiled Explorer</strong> tier gets the ready-to-run projects and demo scenes for Unity and Godot at each library drop, early access and a vote on the next topic. A coffee works too.</p>
  <p class="ss-support__actions">
    <a class="ss-btn" href="https://www.patreon.com/decompiled_art" target="_blank" rel="noopener">Support on Patreon</a>
    <a class="ss-btn" href="https://www.buymeacoffee.com/shaderstory" target="_blank" rel="noopener">Buy me a Coffee</a>
  </p>
  <p class="ss-support__note">Your support helps keep this library open and free for everyone.</p>
</div>
