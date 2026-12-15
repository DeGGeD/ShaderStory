# Shader Story

## Common HLSL Functions: Normalize

> normalize(v) returns the input vector scaled to a unit length (1), preserving its direction.
> This is essential for operations where only direction matters, such as **lighting**, **shading**, **direction vectors**, **interpolation**, and safe use of dot or cross products.

```hlsl
float3 dir = normalize(vec); // vector with length = 1

```

---

### Visual demo 
This shader visualizes how normalize() affects a lerped color value.
You’ll see the difference between raw interpolated colors vs. normalized vectors, which often leads to more balanced or directional outputs.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Normalize/DA_CommonFuncs_Normalize_Demo_01.gif" alt="Shader Story: Function - Normalize" title="Shader Story: Function - Normalize">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Normalize/DA_CommonFuncs_Normalize_Schematic_01.png" alt="Shader Story: Function - Normalize" title="Shader Story: Function - Normalize">
</p>

---

### Try it live

> The same normalized color, live: toggle normalize and watch the brightness change.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/CommonFunctions/Normalize/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/Normalize.js"></script>
-->

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/CommonFunctions/Normalize/Normalize"
{
    Properties
    {
        _Tint_01("Tint_01", Color) = (1,1,1,1)
        _Tint_02("Tint_02", Color) = (1,1,1,1)
        [Toggle(NORMALIZE)]_Normalize("Normalize", int) = 0
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" "RenderPipeline" = "UniversalPipeline" }

        Pass
        {
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag

            #pragma shader_feature_local NORMALIZE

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
            half3 _Tint_01;
            half3 _Tint_02;
            CBUFFER_END

            half2 remap(half2 In, half2 InMinMax, half2 OutMinMax)
            {
                return OutMinMax.x + (In - InMinMax.x) * (OutMinMax.y - OutMinMax.x) / (InMinMax.y - InMinMax.x);
            }

            Varyings vert(Attributes IN)
            {
                Varyings OUT;
                OUT.positionHCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.uvs = IN.uvs;

                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                half lerp_shape = saturate(1 - distance(remap(IN.uvs, half2(0, 1), half2(-1, 1)), half2(0, 0)));
                half3 lerp_color = lerp(_Tint_01.xyz, _Tint_02.xyz, lerp_shape);

                #ifdef NORMALIZE
                    half3 col_output = normalize(lerp_color);
                #else
                    half3 col_output = lerp_color;
                #endif

                return half4(col_output, 1.0);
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

uniform vec4 tint_01 = vec4(1.0, 1.0, 1.0, 1.0);
uniform vec4 tint_02 = vec4(1.0, 1.0, 1.0, 1.0);
uniform bool normalize = false;

vec2 remap(vec2 value, vec2 in_min_max, vec2 out_min_max) {
    return out_min_max.x + (value - in_min_max.x) * (out_min_max.y - out_min_max.x) / (in_min_max.y - in_min_max.x);
}

void fragment() {
    float lerp_shape = clamp(1.0 - distance(remap(UV, vec2(0.0, 1.0), vec2(-1.0, 1.0)), vec2(0.0, 0.0)), 0.0, 1.0);
    vec3 lerp_color = mix(tint_01.xyz, tint_02.xyz, lerp_shape);

    vec3 col_output;
    if (normalize) {
        col_output = normalize(lerp_color);
    } else {
        col_output = lerp_color;
    }
    COLOR = vec4(col_output, 1.0);
}
```

## 🔗 Related Functions

[Dot](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Dot.md) • [Cross](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Cross.md)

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
