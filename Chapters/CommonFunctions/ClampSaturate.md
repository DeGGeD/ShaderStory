# Shader Story

## Common HLSL Functions: Clamp & Saturate

> clamp(x, min, max) restricts a value between a minimum and maximum.
> saturate(x) is a shorthand for clamp(x, 0.0, 1.0). It's faster and widely used for **color clamping**, **masking**, and **value normalization**.

```hlsl
float clamp(float x, float minVal, float maxVal);
float saturate(float x);

```

---
### Visual demo
This shader compares clamp() and saturate() side by side.
Use the toggle to switch between them and observe how glow behavior changes based on defined min/max range.

---
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/ClampSaturate/DA_CommonFuncs_ClampSaturate_Demo_01.gif" alt="Shader Story: Functions - Clamp/Saturate" title="Shader Story: Functions - Clamp/Saturate">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/ClampSaturate/DA_CommonFuncs_ClampSaturate_Schematic_01.png" alt="Shader Story: Functions - Clamp/Saturate" title="Shader Story: Functions - Clamp/Saturate">
</p>

---

### Try it live

> The same clamp and saturate, live: toggle between them and drag the glow and range.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/CommonFunctions/ClampSaturate/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/ClampSaturate.js"></script>
-->

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.

Shader "DecompiledArt/CommonFunctions/ClampSaturate/ClampSaturate"
{
    Properties
    {
        _Tint("Tint", Color) = (1.0, 1.0, 1.0, 1.0)
        _Glow_Radius("Glow_Radius", Range(0.0, 1.0)) = 0.3
        _Glow_Falloff("Glow_Falloff", Range(0.01, 1.0)) = 0.3
        [Toggle(USE_CLAMP)]_UseClamp("useClamp", Int) = 0
        _Clamp_Min("Clamp_Min", Float) = 0.1
        _Clamp_Max("Clamp_Max", Float) = 0.9
    }

    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline" = "UniversalPipeline" }

        Pass
        {
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag

            #pragma shader_feature_local USE_CLAMP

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
            half4 _Tint;
            half _Glow_Radius;
            half _Glow_Falloff;
            half _Clamp_Min;
            half _Clamp_Max;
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
                half2 center = half2(0.5, 0.5);
                half dist = distance(IN.uvs, center);

                half glow_raw = 1.0 - smoothstep(_Glow_Radius, _Glow_Radius + _Glow_Falloff, dist);

                #if defined(USE_CLAMP)
                    half glow_clamped = clamp(glow_raw, _Clamp_Min, _Clamp_Max);
                #else
                    half glow_clamped = saturate(glow_raw);
                #endif

                half3 col_output = glow_clamped * _Tint.xyz;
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

uniform vec4 tint = vec4(1.0, 1.0, 1.0, 1.0);
uniform float glow_radius : hint_range(0.0, 1.0) = 0.3;
uniform float glow_falloff : hint_range(0.01, 1.0) = 0.3;
uniform bool use_clamp = false;
uniform float clamp_min = 0.1;
uniform float clamp_max = 0.9;

void fragment() {
    vec2 center = vec2(0.5, 0.5);
    float dist = distance(UV, center);

    float glow_raw = 1.0 - smoothstep(glow_radius, glow_radius + glow_falloff, dist);

    float glow_clamped;
    if (use_clamp) {
        glow_clamped = clamp(glow_raw, clamp_min, clamp_max);
    } else {
        glow_clamped = clamp(glow_raw, 0.0, 1.0);
    }

    vec3 col_output = glow_clamped * tint.xyz;
    COLOR = vec4(col_output, 1.0);
}
```

## 🔗 Related Functions

[Step]([../Step.md](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Step.md)) • [Smoothstep]([../Smoothstep.md](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md)) • [Remap](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Remap.md) • [Lerp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Lerp.md)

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
