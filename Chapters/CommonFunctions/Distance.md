# Shader Story

## Common HLSL Functions: Distance

> `distance(a, b)` returns the Euclidean distance between two points `a` and `b`.
> It’s useful for **radial falloffs**, **circular masks**, **ripples**, and **proximity-based effects**.

```hlsl
float d = distance(float3(0.0, 0.0, 0.0), float3(1.0, 1.0, 1.0));

```

---

### Visual demo 
This shader visualizes how distance() calculates the separation between world-space positions and a given center point. The result is a smooth radial gradient, often used in glow masks, area effects, and procedural transitions.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Distance/DA_CommonFuncs_Distance_Demo_01.gif" alt="Shader Story: Function - Distance" title="Shader Story: Function - Distance">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Distance/DA_CommonFuncs_Distance_Schematic_01.png" alt="Shader Story: Function - Distance" title="Shader Story: Function - Distance">
</p>

---

### Try it live

> The same point-distance falloff, live: drag the center and the contrast.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/CommonFunctions/Distance/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/Distance.js"></script>
-->

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/CommonFunctions/Distance/Distance"
{
    Properties
    {
        _Pos_X("Pos_X", Range(-10.0, 10.0)) = 0.0
        _Pos_Y("Pos_Y", Range(-10.0, 10.0)) = 0.0
        _Pos_Z("Pos_Z", Range(-10.0, 10.0)) = 0.0
        _Contrast("Contrast", Range(0.01, 8.0)) = 1.0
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
                float3 positionWS : TEXCOORD0;
            };

            CBUFFER_START(UnityPerMaterial)
            half _Pos_X;
            half _Pos_Y;
            half _Pos_Z;
            half _Contrast;
            CBUFFER_END

            Varyings vert(Attributes IN)
            {
                Varyings OUT;

                OUT.positionHCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.positionWS = TransformObjectToWorld(IN.positionOS.xyz);

                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                half3 pos = half3(_Pos_X, _Pos_Y, _Pos_Z);
                half col_output = pow((1 - saturate(distance(pos, IN.positionWS.xyz))), _Contrast);
                

                return half4(col_output.xxx, 1.0);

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

uniform float pos_x = 0.0;
uniform float pos_y = 0.0;
uniform float pos_z = 0.0;
uniform float contrast : hint_range(0.01, 8.0) = 1.0;

varying vec3 v_pos_ws;

void vertex() {
    v_pos_ws = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
    vec3 pos = vec3(pos_x, pos_y, pos_z);
    float col_output = pow((1.0 - clamp(distance(pos, v_pos_ws), 0.0, 1.0)), contrast);
    ALBEDO = vec3(col_output);
}
```

## 🔗 Related Functions

[Length](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Length.md) • [Normalize](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Normalize.md) • [Smoothstep](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md) • [Dot](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Dot.md)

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
