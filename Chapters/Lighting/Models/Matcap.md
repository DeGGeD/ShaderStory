# Shader Story

## Lighting Models : Matcap

> The **Matcap (Material Capture) lighting model** is a screen-space shading technique that uses a pre-rendered texture (the matcap) to simulate complex lighting and reflections without requiring actual scene lights. The texture encodes how a material responds to light from every viewing angle, effectively “capturing” the look of a specific lighting setup.

Originally popularized in sculpting software like ZBrush and Blender. Model allows to visualize materials with minimal performance cost. The lighting effect is achieved by mapping the view-space normal direction of each pixel into the matcap texture, so that the color lookup directly represents the material’s response to light from that view angle.

---

### Visual demo

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Lighting/Models/Matcap/DA_Lighting_Models_Matcap_Demo_01.gif" alt="Shader Story: Lighting Models - Matcap" title="Shader Story: Lighting Models - Matcap">
</p>

---

Complete per-vertex and per-pixel implementations, with detailed comments, are available on [Patreon](https://www.patreon.com/posts/shader-story-140584174).

```hlsl
// Pseudo-code (Complete per-vertex and per-pixel implementations, with detailed comments, are available in the related Patreon post)


// Inputs: normalWS - world-space normal
// Output: matcap color based on view direction

// Convert normal to view space
half3 normalVS = normalize(TransformWorldToViewDir(normalWS)) 

// Map to [0,1] UV space
half2 matcapUV = normalVS.xy * 0.5 + 0.5

// Lookup color
half3 col_matcap = SAMPLE_TEXTURE2D(BaseMap, samplerBaseMap, matcapUV).rgb

// Apply contrast
col_matcap = pow(matcapColor, _MatcapContrast.xxx)

// Adjust brightness
col_matcap *= _MatcapBrightness

// Tint and output
half3 col_output = col_matcap * _Tint.rgb
return half4(col_output, 1.0)

```

---

### Basic idea

The normal direction of each pixel (in view/camera space) determines where to sample from the matcap texture.

The **texture** itself **encodes precomputed lighting** and **reflection information**. Basically, it's a “snapshot” of how a material looks under a specific lighting environment.

Because the lookup depends on the view-space normal, the **shading automatically reacts to camera movement**, mimicking real reflection behavior without actual scene lighting.

This **approach completely bypasses dynamic lights, shadows, or specular calculations**. It’s effectively image-based lighting, but baked into a 2D texture.

### Matcap Equation

> d = T(N_v.xy / 2 + 0.5) ^ γ x b x Tint

Where:

- N_v: surface normal. Transformed into view space
- T(UV): matcap texture sample
- γ: contrast exponent
- b: brightness factor
- Tint: per-material color parameter

---
Matcap shading shows that a single texture can fake complex lighting, reflections, and material depth. It is fast and flexible, and it fits stylized rendering.

This lighting model remains one of the most elegant tricks in a technical artist’s toolbox. Sometimes, less really is more.

---

## 🔗 Related Functions

[Normalize](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Normalize.md) • [Power](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Power.md)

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
