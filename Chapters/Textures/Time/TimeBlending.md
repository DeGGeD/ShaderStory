# Shader Story

## Textures: Blending over Time

> A single texture shows one state. Two textures show a change, and time decides how much of the change you see. **Blending over time** crossfades between two samples with a weight that moves, which is the engine behind day and night, growth and decay, and any transition where the surface becomes something else.

```hlsl
float w = smoothstep(0.0, 1.0, frac(_Time.y / _Duration));
half3 a = SAMPLE_TEXTURE2D(_TexA, s_a, uv).rgb;
half3 b = SAMPLE_TEXTURE2D(_TexB, s_b, uv).rgb;
half3 color = lerp(a, b, w);
```

---

### A weight that moves

The structure is a lerp with a time driven input. Sample texture A, sample texture B, and mix them with a weight that travels from 0 to 1 over the duration you choose. At weight 0 the surface is entirely A. At weight 1 it is entirely B. In between it is a little of both, and the `smoothstep` on the phase gives the transition ease at both ends instead of a hard linear ramp, which is what makes the blend read as a change, not a dissolve of values.

```hlsl
// One full A to B cycle every _Duration seconds:
float phase = frac(_Time.y / _Duration);
float w     = smoothstep(0.0, 1.0, phase);
```

The `frac` is the loop, and it is the same bounded time habit from [UVs & Time](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Time/ScrollingUVs.md) and [Time Wrapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Time/TimeWrapping.md). A phase between 0 and 1 is a local clock the artist can reason about, and the `smoothstep` shapes it into a curve. Those two lines, wrap and shape, are the standard answer to "drive a value with time" in this library.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Time/TimeBlending/DA_Textures_Time_TimeBlending_Figure_01.png" alt="Shader Story: Textures - Blending over Time" title="Shader Story: Textures - Blending over Time">
</p>

### Ping pong, and why it matters

A `frac` runs 0 to 1 and jumps back to 0, so a naive blend snaps from B straight back to A at the end of each cycle, a visible pop if B and A are very different. The standard fix is a **ping pong**, a triangle wave that goes 0 to 1 and back, so the blend runs to B, holds for a moment in the smoothstep's flat shoulder, and returns to A:

```hlsl
float tri  = abs(1.0 - 2.0 * frac(_Time.y / _Duration));  // 0 -> 1 -> 0
float w    = smoothstep(0.0, 1.0, tri);
```

Now the cycle has no discontinuity at all, and the surface breathes between the two states forever. Which shape you want is an art decision, a one way transition with a reset, or a breathing loop, but the machinery is the same: a bounded phase, shaped by a curve, feeding a lerp.

The [easing functions](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Time/EasingFunctions.md) chapter from the vertex animation library is the full catalog of shapes you can put on that phase, and the texture blend is one of the most forgiving places to use them, because two similar textures forgive a lot of curve choice.

---

### What the shader does

The shader blends two textures on a surface, with a duration property and a mode toggle between one-way and ping-pong. One-way shows the pop when the cycle restarts, which is the reason the ping-pong exists; the shaped blend eases between states at both ends.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Time/TimeBlending/DA_Textures_Time_TimeBlending_Schematic_01.svg" alt="Shader Story: Textures: Blending over Time - schematic" title="Shader Story: Textures: Blending over Time - schematic">
</p>
<p align="center"><em>Illustrative schematic: One-way pops at the restart; ping-pong eases at both ends.</em></p>


### Try it live

> Set the cycle duration and flip between one-way and ping pong blending.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/Textures/Time/TimeBlending/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/TimeBlending.js"></script>
-->

---

### Unity URP Shader Code

Two textures, a duration, and the mode toggle between one way and ping pong.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/Textures/Time/TimeBlending/TimeBlending"
{
    Properties
    {
        _TexA("Texture A", 2D) = "white" {}
        _TexB("Texture B", 2D) = "white" {}
        [MainColor] _BaseColor("Base Color", Color) = (1, 1, 1, 1)
        _Duration("Cycle Duration (seconds)", Range(1, 20)) = 6
        [Enum(OneWay,0,PingPong,1)] _Mode("Mode", Float) = 1
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" "RenderPipeline" = "UniversalPipeline" "Queue" = "Geometry" }

        Pass
        {
            Name "ForwardOnly"
            Tags { "LightMode" = "UniversalForward" }

            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            TEXTURE2D(_TexA);   SAMPLER(sampler_TexA);
            TEXTURE2D(_TexB);   SAMPLER(sampler_TexB);

            struct Attributes
            {
                float4 positionOS : POSITION;
                float2 uv         : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float2 uv         : TEXCOORD0;
            };

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                float _Duration;
                half  _Mode;
            CBUFFER_END

            Varyings Vert(Attributes IN)
            {
                Varyings OUT;
                OUT.positionCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.uv = IN.uv;
                return OUT;
            }

            half4 Frag(Varyings IN) : SV_Target
            {
                float phase = frac(_Time.y / _Duration);
                float tri   = abs(1.0 - 2.0 * phase);
                float w     = smoothstep(0.0, 1.0, (_Mode < 0.5h) ? phase : tri);

                half3 a = SAMPLE_TEXTURE2D(_TexA, sampler_TexA, IN.uv).rgb;
                half3 b = SAMPLE_TEXTURE2D(_TexB, sampler_TexB, IN.uv).rgb;
                half3 color = lerp(a, b, w);

                return half4(_BaseColor.rgb * color, _BaseColor.a);
            }

            ENDHLSL
        }
    }

    FallBack Off
}
```

### Godot Shader Code

```glsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Godot 4.7 (canvas_item).

shader_type canvas_item;

uniform sampler2D tex_a : source_color;
uniform sampler2D tex_b : source_color;
uniform vec4 base_color : source_color = vec4(1.0);
// Cycle duration in seconds.
uniform float duration = 6.0;
// 0 = OneWay, 1 = PingPong.
uniform int mode = 1;

void fragment() {
    float phase = fract(TIME / duration);
    float tri = abs(1.0 - 2.0 * phase);
    float w = smoothstep(0.0, 1.0, mode == 0 ? phase : tri);

    vec3 a = texture(tex_a, UV).rgb;
    vec3 b = texture(tex_b, UV).rgb;
    vec3 color = mix(a, b, w);

    COLOR = vec4(base_color.rgb * color, base_color.a);
}
```

---

## 🔗 Related Chapters

[UVs & Time](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Time/ScrollingUVs.md) • [Dissolve](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Time/Dissolve.md) • [Easing Functions](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Time/EasingFunctions.md)

**Related functions:** [Lerp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Lerp.md) • [Smoothstep](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md)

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
