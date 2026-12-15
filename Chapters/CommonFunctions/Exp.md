# Shader Story

## Common HLSL Functions: Exp

> exp(x) computes Euler’s number e raised to the power of x.
> exp2(x) computes 2 raised to the power of x.
> These are useful for creating exponential growth/decay curves, nonlinear fades, and falloff effects like fog or light attenuation.

```hlsl
float exp_result = exp(x);   // e^x
float exp2_result = exp2(x); // 2^x
```

---

### Visual demo 
This shader visualizes exp() and exp2() functions applied to a UV gradient.
The result is a sharply rising curve often used for decay, fadeout, or response curves.
Toggling between exp() and exp2() helps compare their rate of change.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Exp/DA_CommonFuncs_Exp_Demo_01.gif" alt="Shader Story: Function - Exp" title="Shader Story: Function - Exp">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Exp/DA_CommonFuncs_Exp_Schematic_01.png" alt="Shader Story: Function - Exp" title="Shader Story: Function - Exp">
</p>

---

### Try it live

> The same exponential response, live: toggle exp or exp2 and drag the factor.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/CommonFunctions/Exp/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/Exp.js"></script>
-->

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/CommonFunctions/Exp/Exp"
{
    Properties
    {
        _Tint01("Tint01", Color) = (1,1,1,1)
        _Tint02("Tint02", Color) = (1,1,1,1)
        _ExpFactor("ExpFactor", Range(0.01, 3.0)) = 3.0
        [Toggle(USE_EXP2)] _UseExp2("useExp2", Int) = 0

        [Toggle(SHOW_GRAPH)] _ShowGraph("showGraph", Int) = 0
        _GraphLineWidth("Graph_LineWidth", Range(0.005, 0.025)) = 0.02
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

            #pragma shader_feature_local USE_EXP2
            #pragma shader_feature_local SHOW_GRAPH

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
            half3 _Tint01;
            half3 _Tint02;
            half _ExpFactor;
            half _GraphLineWidth;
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
                half uvsX = -IN.uvs.x * _ExpFactor;
                #ifdef USE_EXP2
                    half exp_output = saturate(exp2(uvsX + 0.001));
                #else
                    half exp_output = saturate(exp(uvsX + 0.001));
                #endif

                half3 col_output = lerp(_Tint01, _Tint02, exp_output);

                #ifdef SHOW_GRAPH
                    half graph_line = saturate(1 - smoothstep(0.0, _GraphLineWidth, abs(IN.uvs.y - exp_output)));
                    col_output += graph_line;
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
uniform float exp_factor : hint_range(0.01, 3.0) = 3.0;
uniform bool use_exp2 = false;
uniform bool show_graph = false;
uniform float graph_line_width : hint_range(0.005, 0.025) = 0.02;

void fragment() {
    float uvs_x = -UV.x * exp_factor;
    float exp_output;
    if (use_exp2) {
        exp_output = clamp(exp2(uvs_x + 0.001), 0.0, 1.0);
    } else {
        exp_output = clamp(exp(uvs_x + 0.001), 0.0, 1.0);
    }

    vec3 col_output = mix(tint_01.xyz, tint_02.xyz, exp_output);

    if (show_graph) {
        float graph_line = clamp(1.0 - smoothstep(0.0, graph_line_width, abs(UV.y - exp_output)), 0.0, 1.0);
        col_output += vec3(graph_line);
    }

    COLOR = vec4(col_output, 1.0);
}
```

## 🔗 Related Functions

[Pow](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Power.md) •
[Remap](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Remap.md) • 
[Smoothstep](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md) • 
[Lerp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Lerp.md) • 
[Abs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Abs.md)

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
