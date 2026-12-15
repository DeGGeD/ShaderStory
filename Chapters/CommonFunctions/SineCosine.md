# Shader Story

## Common HLSL Functions: Sine & Cosine

> sin(x) and cos(x) produce smooth, oscillating values between -1 and 1.
> These functions are essential for animations, wave patterns, UV warping, procedural motion, and cyclical behaviors.

```hlsl
float result = sin(x);  // Returns sine of input (radians)
float result = cos(x);  // Returns cosine of input (radians)

```

---

### Visual demo
This shader visualizes either a sine or cosine wave modulated over time.
The result is shaped spatially using UV distance, allowing the wave to pulse or animate across the surface.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/SineCosine/DA_CommonFuncs_SineCosine_Demo_01.gif" alt="Shader Story: Function - Sine/Cosine" title="Shader Story: Function - Sine/Cosine">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/SineCosine/DA_CommonFuncs_SineCosine_Schematic_01.png" alt="Shader Story: Function - Sqrt" title="Shader Story: Function - Sqrt">
</p>

---

### Try it live

> The same pulse, live: toggle sin or cos and drag the frequency.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/CommonFunctions/SineCosine/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/SineCosine.js"></script>
-->

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.

Shader "DecompiledArt/CommonFunctions/SineCosine/SineCosine"
{
    Properties
    {
        _Frequency("Frequency", Range(0.01, 10.0)) = 1.0
        [Toggle(USE_COSINE)] _UseCosine("useCosine", Int) = 0
    }

    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline" = "UniversalPipeline" }

        Pass
        {
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag

            #pragma shader_feature_local USE_COSINE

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
            half _Frequency;
            CBUFFER_END

            Varyings vert (Attributes IN)
            {
                Varyings OUT;

                OUT.positionHCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.uvs = IN.uvs;
                return OUT;
            }

            half2 remap(half2 In, half2 InMinMax, half2 OutMinMax)
            {
                return OutMinMax.x + (In - InMinMax.x) * (OutMinMax.y - OutMinMax.x) / (InMinMax.y - InMinMax.x);
            }

            half4 frag(Varyings IN) : SV_Target
            {
                half time = _TimeParameters.x * _Frequency;
                
                #ifdef USE_COSINE
                    half oscillation = cos(time);
                #else
                    half oscillation = sin(time);
                #endif

                half2 shape = remap(IN.uvs, half2(0, 1), half2(-1, 1));
                shape = saturate(1 - distance(half2(0,0), shape));

                oscillation = (oscillation - 1) + shape;

                half4 col_output = half4(oscillation.xxx, 1.0);
                return col_output;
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

uniform float frequency = 1.0;
uniform bool use_cosine = false;

vec2 remap(vec2 value, vec2 in_min_max, vec2 out_min_max) {
    return out_min_max.x + (value - in_min_max.x) * (out_min_max.y - out_min_max.x) / (in_min_max.y - in_min_max.x);
}

void fragment() {
    float t = TIME * frequency;
    float oscillation;
    if (use_cosine) {
        oscillation = cos(t);
    } else {
        oscillation = sin(t);
    }

    vec2 shape = remap(UV, vec2(0.0, 1.0), vec2(-1.0, 1.0));
    float shape_mask = clamp(1.0 - distance(vec2(0.0, 0.0), shape), 0.0, 1.0);

    oscillation = (oscillation - 1.0) + shape_mask;
    COLOR = vec4(vec3(oscillation), 1.0);
}
```

## 🔗 Related Functions

[Remap](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Remap.md) • [Step](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Step.md) • [Abs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Abs.md) • [Power](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Power.md)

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
