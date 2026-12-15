# Shader Story

## Common HLSL Functions: Negate

> Negating a value flips its sign.  
> Use `-x` or multiply by `-1.0` to invert a value or direction.  
> This is useful for **mirrored UVs**, **reversed gradients**, **animation flipping**, and **directional math**.

```hlsl
float negated = -x;
// or
float negated = x * -1.0;

```

---

### Visual demo 
This shader demonstrates how negation can flip UV-space symmetries.
When toggled, the output inverts horizontally and vertically around the center.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Negate/DA_CommonFuncs_Negate_Demo_01.gif" alt="Shader Story: Function - Negate" title="Shader Story: Function - Negate">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Negate/DA_CommonFuncs_Negate_Schematic_01.png" alt="Shader Story: Function - Negate" title="Shader Story: Function - Negate">
</p>

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/CommonFunctions/Negate/Negate"
{
    Properties
    {
        _UVTile("UVTile", Range(0.5, 10.0)) = 1.0
        [Toggle(USE_NEGATE)] _UseNegate("useNegate", Int) = 0
    }

    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline" = "UniversalPipeline" }

        Pass
        {
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag

            #pragma shader_feature USE_NEGATE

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
            half _UVTile;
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
                #ifdef USE_NEGATE
                    half2 result = mul((frac(i.uvs * _UVTile) - 0.5), -1.0);
                #else
                    half2 result = frac(i.uvs * _UVTile) - 0.5;
                #endif

                half col_output = max(result.x, result.y);
                return half4(col_output, col_output, col_output, 1.0);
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

uniform float uv_tile : hint_range(0.5, 10.0) = 1.0;
uniform bool use_negate = false;

void fragment() {
    vec2 result;
    if (use_negate) {
        result = (fract(UV * uv_tile) - 0.5) * -1.0;
    } else {
        result = fract(UV * uv_tile) - 0.5;
    }
    float col_output = max(result.x, result.y);
    COLOR = vec4(col_output, col_output, col_output, 1.0);
}
```

## 🔗 Related Functions

[Step](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Step.md) • [Remap](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Remap.md) • [Smoothstep](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md)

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
