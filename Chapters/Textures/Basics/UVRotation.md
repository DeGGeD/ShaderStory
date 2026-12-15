# Shader Story

## Textures: Rotating UVs

> Rotating a texture is rotating the UVs, not the texture. You take the point, move it to a pivot, spin it with a two by two rotation, move it back, and sample. Three lines, and a texture that spins without ever leaving its grid.

```hlsl
float2 d = uv - pivot;
float2 ru = half2(
    dot(half2( cosA, sinA), d),
    dot(half2(-sinA, cosA), d)
);
float2 uvOut = pivot + ru;
```

---

### Rotate around a pivot, not around zero

A raw rotation matrix turns points around the origin, which for a 0 to 1 UV is the corner of the texture. You usually want the texture to spin around its **center**, so the rotation happens in three moves. Subtract the pivot to move the center to the origin, apply the rotation, add the pivot back. That is the entire technique, and it is the same translate, rotate, translate pattern you use for any 2D transform.

```hlsl
float2 pivot = half2(0.5, 0.5);
float2 d     = uv - pivot;
half  c      = cos(angle);
half  s      = sin(angle);
float2 rotatedUV = pivot + float2(dot(half2(c, s), d), dot(half2(-s, c), d));
```

The dot products are doing the matrix multiply, one row at a time. Writing it this way keeps the code readable and is exactly as fast as the matrix form, because the compiler turns either one into the same two multiplies.

### One consequence to plan for

Rotate a square texture inside a square UV space, and the corners of the texture wander outside the square while it turns. What you see at the edges depends on the wrap mode. With **Repeat**, the texture spins seamlessly forever, which is the classic look of a rotating dial or a spinning rune. With **Clamp**, the corners smear against the border and the texture looks like it is dragging. So the wrap mode is part of the effect, and you choose it to decide whether rotation reads as a wheel or as a sliding card.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Basics/UVRotation/DA_Textures_Basics_UVRotation_Figure_01.png" alt="Shader Story: Textures - Rotating UVs" title="Shader Story: Textures - Rotating UVs">
</p>

### Driving the angle

The angle is just a number, so anything that makes a number drives the rotation. A slider for a static turn, time for a continuous spin, a noise sample for a wobbling turn. The chapter on [UVs & Time](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Time/ScrollingUVs.md) covers the time part, and the wrap matters there too: a long running session should feed the sine a small angle, not a huge one, which is what [Time Overflow](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Time/TimeOverflow.md) is about.

---

### What the shader does

The shader rotates a circular texture on a quad through a rotation property, with a toggle for Repeat versus Clamp wrap. Repeat turns the texture into a seamless wheel; Clamp smears the corners at the border.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Basics/UVRotation/DA_Textures_Basics_UVRotation_Schematic_01.svg" alt="Shader Story: Textures: Rotating UVs - schematic" title="Shader Story: Textures: Rotating UVs - schematic">
</p>
<p align="center"><em>Illustrative schematic: Repeat wraps seamlessly; clamp smears the corners.</em></p>


### Try it live

> Rotate the UVs around their center, manually or with spin mode.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/Textures/Basics/UVRotation/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/UVRotation.js"></script>
-->

---

### Unity URP Shader Code

One texture, one pivot, one angle. The angle comes from a slider by default, and the wrap mode on the texture import decides the edge behavior.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
// UV rotation: turning a texture around a pivot with a 2x2 matrix.
//
// Rotating UVs is the standard trick for spinning fans, conveyor belts, and
// radar sweeps without touching geometry. The math is a rotation applied to
// the offset from the pivot: recentre, rotate, add the pivot back. Recentring
// first is what keeps the texture spinning around its middle instead of
// orbiting the UV origin in the corner.
//
// Unity 6 / URP notes for real projects:
// - The angle property is in radians to match cos and sin directly. If artists
//   prefer degrees, convert on the C# side or divide by 57.29578 here.
// - Spin mode wraps time with frac() so the phase stays bounded; see the Time
//   Overflow example for why unbounded _Time.y eventually degrades precision.
// - Rotated UVs leave the 0..1 square, so the texture needs Repeat wrap or
//   the corners will show clamped streaks while it spins.

Shader "DecompiledArt/Textures/Basics/UVRotation/UVRotation"
{
    Properties
    {
        _MainTex("Texture", 2D) = "white" {}
        [MainColor] _BaseColor("Base Color", Color) = (1, 1, 1, 1)
        // Radians, 0 to two pi. Manual mode reads this value directly.
        _Angle("Angle (radians)", Range(0, 6.2832)) = 0
        [Enum(Manual,0,Spin,1)] _Mode("Mode", Float) = 0
        // Spin mode only: full turns per second.
        _Speed("Spin Speed", Range(0, 4)) = 1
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

            TEXTURE2D(_MainTex);   SAMPLER(sampler_MainTex);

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
                half  _Angle;
                half  _Mode;
                half  _Speed;
            CBUFFER_END

            Varyings Vert(Attributes IN)
            {
                Varyings OUT;
                OUT.positionCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.uv = IN.uv;   // rotation happens per fragment: cos/sin in a
                                  // vertex shader would be cheaper but the UV
                                  // interpolation across a spinning quad is fine here
                return OUT;
            }

            half4 Frag(Varyings IN) : SV_Target
            {
                // Spin mode derives the angle from wrapped time so the phase
                // never grows past float precision concerns.
                half angle = (_Mode < 0.5h) ? _Angle : frac(_Time.y * _Speed) * 6.2832h;

                // Pivot at the UV center: everything rotates around this point.
                float2 pivot = half2(0.5, 0.5);
                float2 d     = IN.uv - pivot;      // step 1: recentre on the pivot

                // Step 2: the standard 2D rotation, written as two dots so no
                // matrix constructor is needed. c and s are shared by both rows.
                half  c      = cos(angle);
                half  s      = sin(angle);
                // rotatedUV, never "out": that is a reserved HLSL keyword.
                float2 rotatedUV = pivot + float2(dot(half2(c, s), d), dot(half2(-s, c), d));

                // Step 3: add the pivot back so the rotation center is preserved.
                half4 tex = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, rotatedUV);
                return half4(_BaseColor.rgb * tex.rgb, _BaseColor.a);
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

uniform sampler2D main_tex : source_color;
uniform vec4 base_color : source_color = vec4(1.0);
// Radians, 0 to two pi. Manual mode reads this value directly.
uniform float angle = 0.0;
// Spin mode only: full turns per second.
uniform float speed = 1.0;
// 0 = Manual, 1 = Spin.
uniform bool spin = false;

void fragment() {
    float a = spin ? fract(TIME * speed) * 6.2831853 : angle;
    float s = sin(a);
    float c = cos(a);
    vec2 pivot = vec2(0.5);
    vec2 d = UV - pivot;
    // The standard 2D rotation, written as two dots so no matrix constructor
    // is needed (Godot has no mat2(float, float, float, float) form).
    vec2 rotated = vec2(dot(vec2(c, s), d), dot(vec2(-s, c), d));
    vec2 uv = pivot + rotated;
    vec4 tex = texture(main_tex, uv);
    COLOR = vec4(base_color.rgb * tex.rgb, base_color.a);
}
```

---

## 🔗 Related Chapters

[Tiling & Offset](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/TilingOffset.md) • [Bulge UVs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/BulgeUVs.md) • [UVs & Time](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Time/ScrollingUVs.md)

**Related functions:** [Sine/Cosine](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/SineCosine.md) • [Frac](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Frac.md)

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
