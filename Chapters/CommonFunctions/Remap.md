# Shader Story

## Common HLSL Functions: Remap

> `remap(input, inMin, inMax, outMin, outMax)` transforms a value from one range to another.  
> Perfect for **normalization**, **value mapping**, **tone correction**, and **UV adjustments**.

```hlsl
float remap(float input, float inMin, float inMax, float outMin, float outMax)
{
    return lerp(outMin, outMax, (input - inMin) / (inMax - inMin));
}
```

---
### Visual demo
This shader remaps the red channel of a texture from one range to another, based on input sliders.
It demonstrates how input contrast and brightness can be adjusted purely through math.

---
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Remap/DA_CommonFuncs_Remap_Demo_01.gif" alt="Shader Story: Functions - Remap" title="Shader Story: Functions - Remap">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Remap/DA_CommonFuncs_Remap_Schematic_01.png" alt="Shader Story: Functions - Remap" title="Shader Story: Functions - Remap">
</p>

---

### Try it live

> The same remap, live: drag the input and output ranges.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/CommonFunctions/Remap/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/Remap.js"></script>
-->

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.

Shader "DecompiledArt/CommonFunctions/Remap/Remap"
{
    Properties
    {
        _BaseMap("BaseMap", 2D) = "white" {}
        _Remap_MinX_MinY_MaxX_MaxY("Remap_MinX_MinY_MaxX_MaxY", Vector) = (0,1,0,1)
    }

    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline" = "UniversalPipeline" }

        Pass
        {
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            struct Attributes
            {
                float4 positionOS : POSITION;
                half2 uvs : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                half2 uvs : TEXCOORD0;
            };

            CBUFFER_START(UnityPerMaterial)

            TEXTURE2D(_BaseMap);
            SAMPLER(sampler_BaseMap);
            half4 _BaseMap_ST;
            half4 _Remap_MinX_MinY_MaxX_MaxY;

            CBUFFER_END

            half inverseLerp(half inputValue, half minValue, half maxValue)
            {
                return (inputValue - minValue) / (maxValue - minValue);
            }

            half remap(half inputValue, half inMin, half inMax, half outMin, half outMax)
            {
                half normalizedPos = inverseLerp(inputValue, inMin, inMax);
                return lerp(outMin, outMax, normalizedPos);
            }

            Varyings vert (Attributes IN)
            {
                Varyings OUT;

                OUT.positionHCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.uvs = TRANSFORM_TEX(IN.uvs, _BaseMap);

                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                half4 col_baseMap = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, IN.uvs);
                half col_Remap = remap(col_baseMap.r, _Remap_MinX_MinY_MaxX_MaxY.x, _Remap_MinX_MinY_MaxX_MaxY.y,_Remap_MinX_MinY_MaxX_MaxY.z,_Remap_MinX_MinY_MaxX_MaxY.w);

                half4 col_Output = half4(col_Remap, col_Remap, col_Remap, 1.0);
                return col_Output;
            }

            ENDHLSL
        }
    }
}

```
## 🔗 Related Functions

[Step]([../Step.md](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Step.md)) • [Smoothstep]([../Smoothstep.md](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md))

---

## ❤️ Support Shader Story

If this article helped you, consider supporting the project on Patreon: you'll get access to the related source files and reference cheat-sheets.

<p align="center">
  <a href="https://www.patreon.com/decompiled_art" target="_blank">
    <img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Github/ShaderStory_Github_Patreon.jpg" alt="DecompiledArt on Patreon">
  </a>
  <a href="https://www.buymeacoffee.com/shaderstory" target="_blank">
    <img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Github/ShaderStory_Github_BuyMeACoffee.png" alt="DecompiledArt on Buy Me a Coffee">
  </a>
</p>

Your support helps keep this library open and free for everyone.
