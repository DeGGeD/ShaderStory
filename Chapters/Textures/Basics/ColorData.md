# Shader Story

## Textures: Color Data & Sampling

> A texel is not a color. It is four numbers between zero and one that someone decided to call a color. Understanding that decision, especially the difference between how a color is stored and how it is interpreted, is the difference between textures that look right and textures that look washed out.

```hlsl
// What a sample returns, and how the hardware reads it:
half4 tex = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, uv);
// tex.r, tex.g, tex.b, tex.a are all floats in 0..1
```

---

### A texel is a little bundle of channels

Pick any texture and zoom in, and you are looking at a grid of **texels**. Each texel stores a fixed set of **channels**, and the format is decided when the texture is imported, not when you sample it. The most common format is 8 bits per channel: one byte each for red, green, blue, and alpha, giving 256 distinct levels per channel and 16 million colors. A 1024 by 1024 texture in that format takes 4 megabytes of GPU memory, which is why texture size is one of the first things to check when a scene gets heavy.

Other formats trade channels or precision for space. A grayscale mask is one 8 bit channel. A normal map is three channels of 8 or 16 bits. A height or mask texture is often a single channel. The rule to keep: a sample returns one float per channel, always in the range zero to one, and the channel count is a property of the texture, not of your code.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Basics/ColorData/DA_Textures_Basics_ColorData_Figure_01.png" alt="Shader Story: Textures - Color Data" title="Shader Story: Textures - Color Data">
</p>

### Stored versus interpreted: the gamma question

Here is the subtlety that trips people up. The bytes in a texture file are just byte values. The question is how you turn those values into light. Human vision and image formats like JPEG and PNG store colors in a **gamma** (or sRGB) space, where the values are perceptually spaced: they spend more levels where the eye is sensitive, in the darks. Light itself, though, adds and mixes **linearly**.

That is why render pipelines mark color textures as sRGB on import. The hardware decodes them back to linear as part of the sample, so when you add a texture color to a light contribution, the math is physically correct. Data textures, normal maps, masks, height maps, are the opposite: they are numbers, not colors, and must stay linear, or their geometry gets subtly warped. One import setting controls both, and getting it wrong is the classic cause of textures that look too bright, too contrasty, or too soft.

The takeaway is simple: ask yourself for every texture whether it is **color** or **data**, because color textures get sRGB on and data textures get it off, and everything else in this category builds on that habit.

---

### What the shader does

The shader samples a color texture and shows its four channels one at a time. A toggle switches the import interpretation between sRGB and linear, and the difference shows up exactly where you would expect: the mids and shadows shift, the highlights barely move.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Basics/ColorData/DA_Textures_Basics_ColorData_Schematic_01.svg" alt="Shader Story: Textures: Color Data & Sampling - schematic" title="Shader Story: Textures: Color Data & Sampling - schematic">
</p>
<p align="center"><em>Illustrative schematic: One color texture, the four channels.</em></p>

---

### Try it live

> Pick a channel to inspect one number at a time, or force the manual gamma branch and compare against what the importer would give you.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/Textures/Basics/ColorData/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/ColorData.js"></script>
-->
---

### Unity URP Shader Code

One texture, four views. The enum isolates a single channel of the sample into the output, and a second toggle picks the decode so you can compare the two interpretations on the same surface.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
// Color data: what a texture sample actually contains, channel by channel.
//
// A 2D sample returns four normalized values in 0..1 (half4 after the sampler
// does its work). Which of those values mean "color" and which mean "data" is
// an import setting decision: sRGB (Color Texture) gets decoded on sample,
// linear data (Normal, Mask, Metallic maps) must not. This shader exposes one
// channel at a time plus a manual decode toggle so the difference is visible
// in the scene view while you tune imports.
//
// Unity 6 / URP notes for real projects:
// - The pow(2.2) branch below is an approximation of sRGB decoding, good
//   enough for eyeballing. Real pipelines use the full sRGB transfer curve or
//   let the hardware do it via the texture import flag.
// - Channel switches driven by a material property are uniform per draw call.
//   For hot paths prefer shader_feature keywords so each variant compiles to
//   a single swizzle with no branches at all.

Shader "DecompiledArt/Textures/Basics/ColorData/ColorData"
{
    Properties
    {
        _MainTex("Texture", 2D) = "white" {}
        [MainColor] _BaseColor("Base Color", Color) = (1, 1, 1, 1)

        // Pick which channel to show. RGB shows all three as color.
        [Enum(Red,0,Green,1,Blue,2,Alpha,3,RGB,4)] _Channel("Channel", Float) = 4
        // Linear forces the manual gamma branch so you can compare against
        // what the importer's sRGB flag would have given you for free.
        [Enum(Linear,0,sRGB,1)] _Decode("Decode", Float) = 1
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
                half  _Channel;
                half  _Decode;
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
                // The sample arrives already decoded if the texture was
                // imported as sRGB color data. Data textures arrive raw.
                half4 tex = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, IN.uv);

                // Manual decode branch: only for comparison while tuning
                // import settings, never ship this in a hot shader.
                if (_Decode < 0.5h)
                {
                    tex.rgb = pow(tex.rgb, half3(2.2, 2.2, 2.2));
                }

                // Default shows everything; each enum value narrows to one
                // channel so masks and single channel maps can be inspected.
                // Keep v as a half3: assigning tex.rgb to a scalar half would
                // silently truncate to the red channel, and HLSL will not warn.
                half3 v = tex.rgb;              // default: show everything
                if (_Channel < 0.5h)      v = tex.rrr;
                else if (_Channel < 1.5h) v = tex.ggg;
                else if (_Channel < 2.5h) v = tex.bbb;
                else if (_Channel < 3.5h) v = tex.aaa;

                return half4(_BaseColor.rgb * v, _BaseColor.a);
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
// Which channel to show: 0=Red, 1=Green, 2=Blue, 3=Alpha, 4=RGB.
uniform int channel = 4;
// Manual sRGB decode toggle for comparison with the importer's sRGB flag.
uniform bool decode = false;

void fragment() {
    vec4 tex = texture(main_tex, UV);

    if (decode) {
        tex.rgb = pow(tex.rgb, vec3(2.2));
    }

    vec3 v = tex.rgb;
    if (channel == 0) {
        v = tex.rrr;
    } else if (channel == 1) {
        v = tex.ggg;
    } else if (channel == 2) {
        v = tex.bbb;
    } else if (channel == 3) {
        v = tex.aaa;
    }

    COLOR = vec4(base_color.rgb * v, base_color.a);
}
```

---

## 🔗 Related Chapters

[Sampling & Tinting](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/SamplingTinting.md) • [Normal Map Sampling](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/NormalMapSampling.md)

**Related functions:** [Lerp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Lerp.md) • [Remap](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Remap.md)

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
