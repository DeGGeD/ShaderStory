# Shader Story

## Common HLSL Functions: Length

> length(v) returns the magnitude (Euclidean distance) of the input vector v.
> It's useful for **radial gradients**, **falloff masks**, **distance-based effects**.

```hlsl
float len = length(float3(0.5, 0.5, 0.5));

```

---

### Visual demo 
This shader visualizes how length() measures the magnitude of an object-space position offset. The result creates a circular gradient pattern, commonly used in procedural shaders like glow masks, ripples, or distance falloffs.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Length/DA_CommonFuncs_Length_Demo_01.gif" alt="Shader Story: Function - Length" title="Shader Story: Function - Length">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Length/DA_CommonFuncs_Length_Schematic_01.png" alt="Shader Story: Function - Length" title="Shader Story: Function - Length">
</p>

---

### Try it live

> The same length field, live: drag the direction vector.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/CommonFunctions/Length/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/Length.js"></script>
-->

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/CommonFunctions/Length/Length"
{
    Properties
    {
        _Dir_X("Dir_X", Range(-1.0, 1.0)) = 0.0
        _Dir_Y("Dir_Y", Range(-1.0, 1.0)) = 0.0
        _Dir_Z("Dir_Z", Range(-1.0, 1.0)) = 0.0
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" "RenderPipeline" = "UniversalPipeline" }

        Pass
        {
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            struct Attributes
            {
                float4 positionOS : POSITION;
            };

            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                float3 positionOS : TEXCOORD0;
            };

            CBUFFER_START(UnityPerMaterial)
            half _Dir_X;
            half _Dir_Y;
            half _Dir_Z;
            CBUFFER_END

            Varyings vert(Attributes IN)
            {
                Varyings OUT;

                OUT.positionHCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.positionOS = IN.positionOS.xyz;

                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                half3 dir = half3(_Dir_X, _Dir_Y, _Dir_Z);
                half3 col_output = saturate(length(IN.positionOS.xyz + dir) - 1);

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
// CC BY-NC 4.0. The code is adapted for Godot 4.7 (spatial).

shader_type spatial;
render_mode unshaded;

uniform vec3 dir = vec3(0.0, 0.0, 0.0);

varying vec3 v_pos_os;

void vertex() {
    v_pos_os = VERTEX;
}

void fragment() {
    float col_output = clamp(length(v_pos_os + dir) - 1.0, 0.0, 1.0);
    ALBEDO = vec3(col_output);
}
```

## 🔗 Related Functions

[Dot](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Dot.md) • [Normalize](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Normalize.md)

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
