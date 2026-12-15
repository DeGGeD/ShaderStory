# Shader Story

## Lighting Models : Minnaert

> The **Minnaert Model** was originally designed to replicate the way light scatters off the surface of the moon. That is why it’s also called the **Moon Shader**.

Unlike Lambertian lighting, which assumes light scatters evenly in all directions, Minnaert introduces a view-dependent component. This makes it ideal for simulating materials where light tends to backscatter: porous surfaces such as **dust** and **chalk**, fibrous materials like **velvet**, **velour**, **suede**, and **carpets**, and soft rough surfaces such as **cloth** and **unpolished stone**.

The result is a shading effect where surfaces facing the viewer look slightly darker or lighter depending on the chosen roughness parameter. It produces a soft, velvety look that’s very close to the more complex Oren-Nayar model, but cheaper to compute.

---

### Visual demo

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Lighting/Models/Minnaert/DA_Lighting_Models_Minnaert_Demo_01.gif" alt="Shader Story: Lighting Models - Minnaert" title="Shader Story: Lighting Models - Minnaert">
</p>

---

Complete per-vertex and per-pixel implementations, with detailed comments, are available on [Patreon](https://www.patreon.com/posts/shader-story-139479113).

```hlsl
// Pseudo-code (Complete per-vertex and per-pixel implementations, with detailed comments, are available in the related Patreon post)


// World-space directions
float3 viewDirection = normalize(_WorldSpaceCameraPos.xyz - i.posWorld.xyz);

// Lambertian cosine falloff
float NdotL = max(0.0, dot(normalDirection, lightDirection));
float NdotV = max(0.0, dot(normalDirection, viewDirection));

// Minnaert factor (view-dependent diffuse)
float minnaertFactor = saturate(NdotL pow(NdotL NdotV, _Roughness));

// Apply diffuse color
float3 lightingModel = minnaertFactor * diffuseColor;

// Light attenuation and final output
float attenuation = LIGHT_ATTENUATION(i);
float3 attenColor = attenuation * _LightColor0.rgb;
half4 finalColor = half4(lightingModel * attenColor, 1.0);

```

---

### Basic idea

Light travels from the source, hits the surface, and reaches the viewer.

1. **Diffuse (Lambertian):** Compute the cosine falloff (dot(N, L)) to measure how directly light hits the surface.
2. **View Dependency:** Compute dot(N, V) to measure how directly the viewer looks at the surface.
3. **Minnaert Adjustment:** Multiply dot(N, L) by (dot(N, L) x dot(N, V))^k to darken grazing angles based on the chosen roughness k.
4. **Final Shading:** Multiply the Minnaert factor by the surface diffuse color, light color, and attenuation to get the final shaded result.

### Minnaert Equation

> d = Σ (from i=0 to n) [ I_i x atten_i x diffuseFactor x clamp( (max(0.0, dot(N, L_i)))^(1.0 + k) x (max(0.0, dot(N, V)))^k , 0.0, 1.0 ) ]

Where:

**I_i**: per-light intensity & color
**atten_i**: per-light attenuation (distance/shadows)
**N**: surface normal
**L_i**: light direction
**V**: view direction
**k**: Minnaert exponent (roughness)
- k=0: plain Lambertian
- k>0: darkens edges

---

## 🔗 Related Functions

[Max](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/MinMax.md) • [Dot](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Dot.md) • [Saturate](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/ClampSaturate.md)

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
