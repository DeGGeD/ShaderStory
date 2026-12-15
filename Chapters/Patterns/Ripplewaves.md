# Shader Story

## Patterns & Shapes: Ripplewaves

> This pattern uses **radial distance** from the center combined with a **sine wave** and **smoothstep()** to create concentric ripple rings.
Great for water ripple effects, radial gradients, or stylized wave patterns.



```hlsl
half2 uvs_centered = uv - 0.5;
half dist = length(uvs_centered);

half wave = sin(dist * frequency);
half mask_wave = smoothstep(1.0 - thickness, 1.0, abs(wave));
```

---

### Visual demo
This shader calculates the distance from the UV center, applies a sine wave modulated by frequency, then uses smoothstep to create soft edges around the ripples.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Patterns/DA_Patterns_Ripplewaves_Demo_01.gif" alt="Shader Story: Patterns - Ripplewaves" title="Shader Story: Patterns - Ripplewaves">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Patterns/DA_Patterns_Ripplewaves_Schematic_01.png" alt="Shader Story: Patterns - Ripplewaves" title="Shader Story: Patterns - Ripplewaves">
</p>


### Try it live

> sin(distance * frequency) makes the rings; thickness shapes them.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/Patterns/Ripplewaves/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/Ripplewaves.js"></script>
-->

---

### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/Patterns/RippleWaves/RippleWaves"
{
    Properties
    {
        _Tint_01("Tint_01", Color) = (1,1,1,1)
        _Tint_02("Tint_02", Color) = (0,0,0,1)
        _RippleWaves_Frequency("RippleWaves_Frequency", Float) = 20.0
        _RippleWaves_Thickness("RippleWaves_Thickness", Range(0.01, 1.0)) = 0.1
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
                half2 uvs : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                half2 uvs : TEXCOORD0;
            };

            CBUFFER_START(UnityPerMaterial)
            half4 _Tint_01;
            half4 _Tint_02;
            half _RippleWaves_Frequency;
            half _RippleWaves_Thickness;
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
                half2 uvs_centered = IN.uvs - 0.5;
                half dist = length(uvs_centered);

                half wave = sin(dist * _RippleWaves_Frequency);
                half mask_wave = smoothstep(1.0 - _RippleWaves_Thickness, 1.0, abs(wave));

                half3 col_output = lerp(_Tint_01.xyz, _Tint_02.xyz, 1.0 - mask_wave);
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

uniform vec4 tint_01 : source_color = vec4(1.0, 1.0, 1.0, 1.0);
uniform vec4 tint_02 : source_color = vec4(0.0, 0.0, 0.0, 1.0);
uniform float frequency = 20.0;
uniform float thickness = 0.1;

void fragment() {
    // Concentric sine waves from the UV center, thresholded by thickness.
    vec2 uvs_centered = UV - vec2(0.5, 0.5);
    float dist = length(uvs_centered);

    float wave = sin(dist * frequency);
    float mask_wave = smoothstep(1.0 - thickness, 1.0, abs(wave));

    vec3 col_output = mix(tint_01.rgb, tint_02.rgb, 1.0 - mask_wave);

    COLOR = vec4(col_output, 1.0);
}
```

---

## 🔗 Related Functions

[Sine/Cosine](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/SineCosine.md) • [Smoothstep](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md) • [Length](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Length.md)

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
