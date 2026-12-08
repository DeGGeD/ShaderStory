# Shader Story

## Common HLSL Functions: Fmod

> fmod(x, y) returns the remainder of x divided by y, preserving the sign of the numerator.
> It's especially useful for **tiling patterns**, **time wrapping**, and **procedural animation**.

```hlsl
float fmod(float x, float y);
```

---

### Visual demo
This shader uses fmod to generate animated, scrolling vertical stripes.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Fmod/DA_CommonFuncs_Fmod_Demo_01.gif" alt="Shader Story: Function - Fmod" title="Shader Story: Function - Fmod">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Fmod/DA_CommonFuncs_Fmod_Schematic_01.png" alt="Shader Story: Function - Fmod" title="Shader Story: Function - Fmod">
</p>

---

### Try it live

> The same remainder, live: drag the speed and the line width.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/CommonFunctions/Fmod/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/Fmod.js"></script>
-->

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.

Shader "DecompiledArt/CommonFunctions/Fmod/Fmod"
{
    Properties
    {
        _Tint_01("Tint_01", Color) = (1,1,1,1)
        _Tint_02("Tint_02", Color) = (0,0,0,1)
        _Line_Width("Line_Width", Range(0.01, 2.0)) = 0.2
        _Speed("Speed", Float) = 1.0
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
                half2 uvs: TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                half2 uvs: TEXCOORD0;
            };

            CBUFFER_START(UnityPerMaterial)
            half4 _Tint_01;
            half4 _Tint_02;
            half _Line_Width;
            half _Speed;
            CBUFFER_END

            Varyings vert (Attributes IN)
            {
                Varyings OUT;

                OUT.positionHCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.uvs = IN.uvs;
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                half uv_x = IN.uvs.x + (_Time.y * _Speed); 
                half mask_line = step(_Line_Width, fmod(uv_x, 1.0));

                half3 col_output = lerp(_Tint_01, _Tint_02, mask_line).xyz;

                return half4(col_output, 1.0);
            }

            ENDHLSL
        }
    }
}

```
## 🔗 Related Functions

[Smoothstep]([../Smoothstep.md](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md)) • [Step](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Step.md) • [Frac](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Frac.md) • [Lerp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Lerp.md)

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
