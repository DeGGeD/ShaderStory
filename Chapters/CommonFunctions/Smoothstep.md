# Shader Story

## Common HLSL Functions: Smoothstep

> `smoothstep(edge_01, edge_02, x)` returns a smooth Hermite interpolation between `0.0` and `1.0`, based on the value of `x` within the `[edge_01, edge_02]` range. 
>  It’s perfect for **soft transitions**, **anti-aliased masks**, **gradients**, and **stylized blending**.

```hlsl
float smoothstep(float edge_01_, float edge_02_, float x);
```

---

### Visual demo 
This example uses smoothstep() across the horizontal UV axis, producing a smooth vertical blend between two colors.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Smoothstep/DA_CommonFuncs_Smoothstep_Demo_01.gif" alt="Shader Story: Function - Smoothstep" title="Shader Story: Function - Smoothstep">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Smoothstep/DA_CommonFuncs_Smoothstep_Schematic_01.png" alt="Shader Story: Function - Smoothstep" title="Shader Story: Function - Smoothstep">
</p>

---

### Try it live

> The same smooth transition, live: drag both edges of the band.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/CommonFunctions/Smoothstep/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/Smoothstep.js"></script>
-->

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.

Shader "DecompiledArt/CommonFunctions/Smoothstep/Smoothstep"
{
    Properties
    {
        _Tint01("Tint01", Color) = (1,1,1,1)
        _Tint02("Tint02", Color) = (1,1,1,1)
        _StepEdgeStart("StepEdgeStart", Range(0.0 ,1.0)) = 1.0
        _StepEdgeEnd("StepEdgeEnd", Range(0.0 ,1.0)) = 1.0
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
            half4 _Tint01;
            half4 _Tint02;
            half _StepEdgeStart;
            half _StepEdgeEnd;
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
                half edge_step = smoothstep(_StepEdgeStart, _StepEdgeEnd, i.uvs.x);

                half3 col_smoothstep = lerp(_Tint01.xyz, _Tint02.xyz, edge_step);
                half4 col_output = half4(col_smoothstep, 1.0);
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

uniform vec4 tint_01 = vec4(1.0, 1.0, 1.0, 1.0);
uniform vec4 tint_02 = vec4(1.0, 1.0, 1.0, 1.0);
uniform float step_edge_start : hint_range(0.0, 1.0) = 1.0;
uniform float step_edge_end : hint_range(0.0, 1.0) = 1.0;

void fragment() {
    float edge_step = smoothstep(step_edge_start, step_edge_end, UV.x);
    vec3 col_smoothstep = mix(tint_01.xyz, tint_02.xyz, edge_step);
    COLOR = vec4(col_smoothstep, 1.0);
}
```

## 🔗 Related Functions

[Step]([../Step.md](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Step.md)) • [Remap](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Remap.md)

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
