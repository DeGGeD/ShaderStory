# Shader Story

## Common HLSL Functions: Min/Max

> `min(a, b)` and `max(a, b)` return the smaller or larger of two values, respectively.  
> Great for **clamping**, **thresholding**, **UV bounding**, and **shader logic control**.

```hlsl
float min(float a, float b);
float max(float a, float b);
```

---
### Visual demo
This shader applies either `min()` or `max()` to the horizontal UV axis depending on the toggle.  
It demonstrates how values are limited based on shader input.

---
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/MinMax/DA_CommonFuncs_MinMax_Demo_01.gif" alt="Shader Story: Functions - Min/Max" title="Shader Story: Functions - Min/Max">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/MinMax/DA_CommonFuncs_MinMax_Schematic_01.png" alt="Shader Story: Functions - Min/Max" title="Shader Story: Functions - Min/Max">
</p>

---

### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.

Shader "DecompiledArt/CommonFunctions/MinMax/MinMax"
{
    Properties
    {
        _Min("Min", Range(0.0, 1.0)) = 0.0
        _Max("Max", Range(0.0, 1.0)) = 0.0
        [Toggle(SHOW_MAX)] _ShowMax("showMax", Int) = 0
    }

    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline" = "UniversalPipeline" }

        Pass
        {
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag

            #pragma shader_feature SHOW_MAX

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
            half _Min;
            half _Max;
            CBUFFER_END

            Varyings vert (Attributes IN)
            {
                Varyings OUT;

                OUT.positionHCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.uvs = IN.uvs;
                return OUT;
            }

            half4 frag(Varyings i) : SV_Target
            {
                #ifdef SHOW_MAX
                    half result = max(i.uvs.x, _Max);
                #else
                    half result = min(i.uvs.x, _Min);
                #endif

                return half4(result, result, result, 1.0);
            }

            ENDHLSL
        }
    }
}
```
### Godot Shader Code

```glsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Godot 4.7 (canvas_item).

shader_type canvas_item;

uniform float min_value = 0.0;
uniform float max_value = 0.0;
uniform bool show_max = false;

void fragment() {
    float result;
    if (show_max) {
        result = max(UV.x, max_value);
    } else {
        result = min(UV.x, min_value);
    }
    COLOR = vec4(result, result, result, 1.0);
}
```

## 🔗 Related Functions

[Step]([../Step.md](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Step.md)) • [Smoothstep]([../Smoothstep.md](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md)) • [Remap](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Remap.md)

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
