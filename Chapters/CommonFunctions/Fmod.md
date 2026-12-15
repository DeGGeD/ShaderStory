# Shader Story

## Common HLSL Functions: Fmod

> fmod(x, y) returns the remainder of x divided by y, preserving the sign of the numerator.
> It's especially useful for **tiling patterns**, **time wrapping**, and **procedural animation**.

```hlsl
float fmod(float x, float y);
```

---

### Visual demo
This shader uses fmod to generate animated, scrolling vertical stripes.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Fmod/DA_CommonFuncs_Fmod_Demo_01.gif" alt="Shader Story: Function - Fmod" title="Shader Story: Function - Fmod">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Fmod/DA_CommonFuncs_Fmod_Schematic_01.png" alt="Shader Story: Function - Fmod" title="Shader Story: Function - Fmod">
</p>

---

### Try it live

> The same remainder, live: drag the speed and the line width.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/CommonFunctions/Fmod/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/Fmod.js"></script>
-->

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.

Shader "DecompiledArt/CommonFunctions/Fmod/Fmod"
{
    Properties
    {
        _Tint_01("Tint_01", Color) = (1,1,1,1)
        _Tint_02("Tint_02", Color) = (0,0,0,1)
        _Line_Width("Line_Width", Range(0.01, 2.0)) = 0.2
        _Speed("Speed", Float) = 1.0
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
            half4 _Tint_01;
            half4 _Tint_02;
            half _Line_Width;
            half _Speed;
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
                half uv_x = IN.uvs.x + (_Time.y * _Speed); 
                half mask_line = step(_Line_Width, fmod(uv_x, 1.0));

                half3 col_output = lerp(_Tint_01, _Tint_02, mask_line).xyz;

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
uniform vec4 tint_02 = vec4(0.0, 0.0, 0.0, 1.0);
uniform float line_width : hint_range(0.01, 2.0) = 0.2;
uniform float speed = 1.0;

void fragment() {
    float uv_x = UV.x + (TIME * speed);
    float mask_line = step(line_width, mod(uv_x, 1.0));

    vec3 col_output = mix(tint_01.xyz, tint_02.xyz, mask_line);
    COLOR = vec4(col_output, 1.0);
}
```

## 🔗 Related Functions

[Smoothstep]([../Smoothstep.md](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md)) • [Step](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Step.md) • [Frac](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Frac.md) • [Lerp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Lerp.md)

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
