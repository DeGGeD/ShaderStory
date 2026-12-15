# Shader Story

## Textures: Bulge UVs

> A **bulge** pushes the texture's UVs radially away from a point, so the texture appears to swell outward around it, like the surface is inflating under your finger. It is the effect behind the Diablo style "peek", where clicking a locked chest or a sealed door bulges the texture and reveals what is hidden underneath.

```hlsl
float2 d     = uv - _Center;
float  dist  = length(d);
float  push  = smoothstep(_Radius, 0.0, dist);   // 1 at center, 0 past the radius
float2 uvOut = uv + (d / max(dist, 1e-4)) * push * _Strength;
```

---

### Push, with a falloff

The effect is a radial displacement of the UV, and it has three ingredients. The **center** is the point the bulge radiates from, which you author as a UV coordinate or drive with a pointer or a hit position. The **radius** is how far the push reaches. And the **falloff** is the curve that decides how hard each texel is pushed, strong at the center, zero past the radius, so the effect fades out instead of ending in a hard ring.

The displacement direction is the normalized vector from center to point, and the amount is the falloff times a strength:

```hlsl
float2 dir   = d / max(dist, 1e-4);              // unit vector, away from center
float  push  = smoothstep(_Radius, 0.0, dist);  // 1 inside, fading to 0
uv          += dir * push * _Strength;
```

`smoothstep` here is used with its arguments reversed on purpose: `smoothstep(edge0, edge1, x)` with `edge0 > edge1` gives a 1 at the center falling smoothly to 0 at the radius, a soft lens profile. The `max(dist, 1e-4)` keeps the normalize from blowing up exactly at the center, where the direction is undefined, and the one texel that hits it is invisible anyway.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Projections/BulgeUVs/DA_Textures_Projections_BulgeUVs_Figure_01.png" alt="Shader Story: Textures - Bulge UVs" title="Shader Story: Textures - Bulge UVs">
</p>

### The peek: hide one texture behind another

The famous use is a **reveal**. The surface shows texture A on top of texture B. The bulge is not the effect itself, it is the *mask*: where the UVs have been pushed, the top texture is now sampling a displaced spot, and you use the push amount to crossfade to the hidden texture underneath:

```hlsl
half3 top    = SAMPLE_TEXTURE2D(_TopTex, s, uvOut).rgb;    // displaced
half3 hidden = SAMPLE_TEXTURE2D(_HiddenTex, s, uv).rgb;    // not displaced
half3 color  = lerp(top, hidden, saturate(push * _Reveal));
```

The hidden layer samples at the *original* UV, so it does not move. The top layer moves out of the way. The result reads as the surface swelling to show what was behind it, and it costs one extra sample and a lerp. The same shape of trick, displaced top layer, static bottom layer, is how you would do a ripple that uncovers a layer, or a magnet that pulls a pattern toward a point, by flipping the sign of the strength to pull instead of push.

One art direction note: because the falloff is a curve, the *look* of the bulge is almost entirely the shape of that curve. A smoothstep is a soft lens, a sharper `pow` of the falloff is a tight poke, and an animated radius gives the swelling its sense of physical pressure. The math is simple; the feel is the curve.

---

### What the shader does

The shader displaces the top layer radially around a bulge center while the bottom layer stays put. A reveal property decides how much of the hidden layer the bulge exposes, and the seam between the two layers traces the falloff curve.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Projections/BulgeUVs/DA_Textures_Projections_BulgeUVs_Schematic_01.svg" alt="Shader Story: Textures: Bulge UVs - schematic" title="Shader Story: Textures: Bulge UVs - schematic">
</p>
<p align="center"><em>Illustrative schematic: Top layer displaces radially; the reveal decides what shows.</em></p>

---

### Unity URP Shader Code

Center, radius, strength, and the reveal blend between a displaced top texture and a static hidden one.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/Textures/Projections/BulgeUVs/BulgeUVs"
{
    Properties
    {
        _TopTex("Top Texture", 2D) = "white" {}
        _HiddenTex("Hidden Texture", 2D) = "black" {}
        [MainColor] _BaseColor("Base Color", Color) = (1, 1, 1, 1)
        _Center("Bulge Center", Vector) = (0.5, 0.5, 0, 0)
        _Radius("Radius", Range(0.01, 0.5)) = 0.2
        _Strength("Push Strength", Range(0, 0.5)) = 0.15
        _Reveal("Reveal", Range(0, 1)) = 1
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

            TEXTURE2D(_TopTex);     SAMPLER(sampler_TopTex);
            TEXTURE2D(_HiddenTex);  SAMPLER(sampler_HiddenTex);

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
                half2 _Center;
                half  _Radius;
                half  _Strength;
                half  _Reveal;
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
                float2 d     = IN.uv - _Center;
                float  dist  = length(d);
                float  push  = smoothstep(_Radius, 0.0, dist);
                float2 dir   = d / max(dist, 1e-4);
                float2 uvOut = IN.uv + dir * push * _Strength;

                half3 top    = SAMPLE_TEXTURE2D(_TopTex, sampler_TopTex, uvOut).rgb;
                half3 hidden = SAMPLE_TEXTURE2D(_HiddenTex, sampler_HiddenTex, IN.uv).rgb;
                half3 color  = lerp(top, hidden, saturate(push) * _Reveal);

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

uniform sampler2D top_tex : source_color;
uniform sampler2D hidden_tex : source_color;
uniform vec4 base_color : source_color = vec4(1.0);
uniform vec2 bulge_center = vec2(0.5, 0.5);
uniform float radius = 0.2;
uniform float strength = 0.15;
uniform float reveal = 1.0;

void fragment() {
    vec2 d = UV - bulge_center;
    float dist = length(d);
    float push = smoothstep(radius, 0.0, dist);
    vec2 dir = d / max(dist, 0.0001);
    vec2 uv = UV + dir * push * strength;

    vec3 top = texture(top_tex, uv).rgb;
    vec3 hidden = texture(hidden_tex, UV).rgb;
    vec3 color = mix(top, hidden, clamp(push, 0.0, 1.0) * reveal);

    COLOR = vec4(base_color.rgb * color, base_color.a);
}
```

---

## 🔗 Related Chapters

[Rotating UVs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/UVRotation.md) • [Parallax Mapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/ParallaxMapping.md)

**Related functions:** [Smoothstep](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md) • [Length](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Length.md)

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
