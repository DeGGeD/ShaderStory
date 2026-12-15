# Shader Story

## Common HLSL Functions: Power

> `pow(x, y)` raises `x` to the power of `y`.  
> This is useful for **remapping gradients**, shaping data like **falloff masks**, **lighting ramps**, or **animation curves**.

```hlsl
float result = pow(x, y);
float2 result = pow(float2(x1, x2), y);
float3 result = pow(float3(x, y, z), 2.0);
```

---

### Visual demo 
This shader visualizes the pow() function by remapping a horizontal UV gradient.
The power exponent reshapes the curve: values below 1 bend it upward (fast rise), values above 1 bend it downward (slow rise), which is useful for biasing interpolation or nonlinear fading.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Power/DA_CommonFuncs_Power_Demo_01.gif" alt="Shader Story: Function - Power" title="Shader Story: Function - Power">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Power/DA_CommonFuncs_Power_Schematic_01.png" alt="Shader Story: Function - Power" title="Shader Story: Function - Power">
</p>

---

### Try it live

> The same power reshape, live: drag the exponent and toggle the graph line.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/CommonFunctions/Power/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/Power.js"></script>
-->

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.

Shader "DecompiledArt/CommonFunctions/Power/Power"
{
    Properties
    {
        _Tint01("Tint01", Color) = (1,1,1,1)
        _Tint02("Tint02", Color) = (1,1,1,1)
        _Power("Power", Range(0.01, 10)) = 1.0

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
            half _Power;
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
                half value_for_viz = pow(abs(IN.uvs.x), _Power);
                half3 col_output = lerp(_Tint01, _Tint02, value_for_viz);

                #ifdef SHOW_GRAPH
                    half graph_line = saturate(1 - smoothstep(0.0, _GraphLineWidth, abs(IN.uvs.y - value_for_viz)));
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
uniform float power : hint_range(0.01, 10.0) = 1.0;
uniform bool show_graph = false;
uniform float graph_line_width : hint_range(0.005, 0.025) = 0.02;

void fragment() {
    float value_for_viz = pow(abs(UV.x), power);
    vec3 col_output = mix(tint_01.xyz, tint_02.xyz, value_for_viz);

    if (show_graph) {
        float graph_line = clamp(1.0 - smoothstep(0.0, graph_line_width, abs(UV.y - value_for_viz)), 0.0, 1.0);
        col_output += vec3(graph_line);
    }

    COLOR = vec4(col_output, 1.0);
}
```

## 🔗 Related Functions

[Abs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Abs.md) • [Step](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Step.md) • [Remap](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Remap.md) • [Smoothstep](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md)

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
