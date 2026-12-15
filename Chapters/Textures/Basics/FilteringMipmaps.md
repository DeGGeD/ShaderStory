# Shader Story

## Textures: Filtering & Mipmaps

> Your UV lands between texels almost all the time. **Filtering** is the rule for what the GPU answers when that happens, and **mipmaps** are the answer to what the GPU should answer when the whole texture has shrunk to a few pixels on screen. Both are decided at import time, and both are the reason a texture looks right at distance instead of shimmering.

```hlsl
// The sample picks the rule; the import settings define it:
half4 tex = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, uv);
```

---

### One texel, two texels, or a neighborhood

When a pixel needs a value from a texture, the UV rarely points exactly at a texel center. The GPU has to decide which texel, or blend of texels, to return. That decision is the **filter**, and there are two levels of it.

**Magnification** is when the texture is bigger on screen than it is in memory, one texel covers several pixels. The choices are **point**, which picks the single nearest texel and gives a crisp, aliased look, and **bilinear**, which blends the four texels around the UV and gives a smooth one. Point is a style choice, pixels and retro looks love it. Bilinear is the safe default.

**Minification** is when the texture is smaller on screen than it is in memory, several texels fight over one pixel. This is where aliasing gets ugly: a naive nearest texel pick flickers as the camera moves, because the "nearest" choice jumps from texel to texel. Mipmaps are the cure, and they are worth understanding properly, because they are the single most important quality setting on a texture.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Basics/FilteringMipmaps/DA_Textures_Basics_FilteringMipmaps_Figure_01.png" alt="Shader Story: Textures - Filtering and Mipmaps" title="Shader Story: Textures - Filtering and Mipmaps">
</p>

### The mip chain

A **mipmap chain** is a pyramid of copies of the texture, each one half the linear size of the last: the original, then half, then a quarter, down to a single texel. For a 1024 by 1024 texture the chain is about 1.33 times the original size, a third of extra memory, which is the price of the effect.

The sampler picks the level of the chain that matches the on screen size of the texture at that pixel, and filters within that level. Distant surfaces read the small, blurry copies, where one pixel honestly covers many texels, and close surfaces read the sharp original. The blur of a mip is not a defect, it is an honest average, and that is exactly why it kills the shimmer.

The final setting is **anisotropic filtering**, which fixes the last case: a large surface seen at a shallow angle, a floor stretching to the horizon. There the texture is minified strongly in one direction but not the other, and a square average would smear it. Anisotropy samples an elongated neighborhood along the stretch instead, and it is why distant floors and roads stay sharp. It costs a little, and the quality difference at grazing angles is large enough that modern projects turn it on almost everywhere.

### Choosing the settings

The pattern that covers 90% of cases: color and detail textures get bilinear with trilinear mips and moderate anisotropy. Retro and pixel art get point filtering with no mips, because the aliasing is the look. Data textures, masks, normal maps, get the same filtering as the texture they belong to, usually bilinear, so they blur in step with the color they modify.

---

### What the shader does

The shader samples the same fine texture with a point, bilinear, trilinear or anisotropic mode. The distant part of the surface goes from shimmering to stable while the near part stays sharp, which shows exactly what each setting is for.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Basics/FilteringMipmaps/DA_Textures_Basics_FilteringMipmaps_Schematic_01.svg" alt="Shader Story: Textures: Filtering & Mipmaps - schematic" title="Shader Story: Textures: Filtering & Mipmaps - schematic">
</p>
<p align="center"><em>Illustrative schematic: Near sharp, far stable.</em></p>

---

### Try it live

> Zoom out or raise the fixed level and watch the stripes blur. The standard path lets the hardware pick the level instead.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/Textures/Basics/FilteringMipmaps/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/FilteringMipmaps.js"></script>
-->
---

### Unity URP Shader Code

The filtering behavior lives on the sampler, which the pipeline builds from the import settings, so the shader side is just a sample. To make the effect explicit, this pass also gives a fixed level of detail through `SAMPLE_TEXTURE2D_LOD`, which samples a chosen mip directly, handy for previews and for effects that want a specific amount of blur.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
// Filtering and mipmaps: which level of detail a sample comes from.
//
// The shader picks the sampling rule, the texture importer defines what each
// rule can do. Standard mode lets the hardware choose a mip from screen space
// derivatives; fixed LOD mode overrides that choice with an explicit level,
// which is how you debug "why is my texture blurry up close" and how stylized
// looks (flat colors, pixel art) are often achieved on purpose.
//
// Unity 6 / URP notes for real projects:
// - SAMPLE_TEXTURE2D_LOD skips derivative computation. Use it when sampling
//   outside the normal flow (projection textures, custom layouts) where the
//   hardware derivatives would be meaningless.
// - If Fixed Mip Level shows banding or aliasing, check the importer's mip
//   chain settings first: Non Power of Texture assets without mipmaps clamp
//   every LOD request to level 0.
// - The mode branch is uniform per draw call and cheap; keep it as a property
//   for tooling shaders, promote to shader_feature for gameplay materials.

Shader "DecompiledArt/Textures/Basics/FilteringMipmaps/FilteringMipmaps"
{
    Properties
    {
        _MainTex("Texture", 2D) = "white" {}
        [MainColor] _BaseColor("Base Color", Color) = (1, 1, 1, 1)
        // Only meaningful in FixedLOD mode. The slider is float backed so the
        // inspector shows a proper 0 to 8 slider; Frag rounds it to a whole
        // number before it reaches the sampler. Values above the texture's mip
        // count clamp to the smallest available level.
        [Range(0, 8)] _MipLevel("Fixed Mip Level", Float) = 0
        [Enum(Standard,0,FixedLOD,1)] _Mode("Mode", Float) = 0
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" "RenderPipeline" = "UniversalPipeline" "Queue" = "Geometry" }

        Pass
        {
            Name "ForwardOnly"
            Tags { "LightMode" = "UniversalForward" }

            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            TEXTURE2D(_MainTex);   SAMPLER(sampler_MainTex);

            struct Attributes
            {
                float4 positionOS : POSITION;
                float2 uv         : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float2 uv         : TEXCOORD0;
            };

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                float _MipLevel;   // slider value, rounded to an int in Frag
                half  _Mode;
            CBUFFER_END

            Varyings Vert(Attributes IN)
            {
                Varyings OUT;
                OUT.positionCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.uv = IN.uv;
                return OUT;
            }

            half4 Frag(Varyings IN) : SV_Target
            {
                half4 tex;
                if (_Mode < 0.5h)
                    // Standard path: hardware derivatives pick the mip level
                    // from how fast UVs change across the screen.
                    tex = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, IN.uv);
                else
                {
                    // Explicit level: no derivative math happens at all. The
                    // slider arrives as a float, so round it to a whole number
                    // before handing it over as the integer LOD argument.
                    tex = SAMPLE_TEXTURE2D_LOD(_MainTex, sampler_MainTex, IN.uv, (int)round(_MipLevel));
                }
                return half4(_BaseColor.rgb * tex.rgb, _BaseColor.a);
            }

            ENDHLSL
        }
    }

    FallBack Off
}
```

### Godot Shader Code

```glsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Godot 4.7 (canvas_item).

shader_type canvas_item;

uniform sampler2D main_tex : source_color;
uniform vec4 base_color : source_color = vec4(1.0);
// Godot's texture() always samples with the texture's own filter/mip settings;
// there is no explicit LOD argument in the language. The mip level is chosen by
// the hardware from the UV derivatives, exactly as Unity's standard path does.
uniform float mip_level : hint_range(0.0, 8.0) = 0.0;

void fragment() {
    vec4 tex = texture(main_tex, UV);
    COLOR = vec4(base_color.rgb * tex.rgb, base_color.a);
}
```

Set the texture import to the mode you are comparing against, and the slider shows you what each mip level actually looks like when you force it.

---

## 🔗 Related Chapters

[Sampling & Tinting](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/SamplingTinting.md) • [Manual Filtering](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/ManualFiltering.md)

**Related functions:** [Lerp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Lerp.md)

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
