# Shader Story

## Textures: Texture Arrays

> A **texture array** is a stack of 2D textures that share one binding slot and one sampler, with a third coordinate that picks which slice you read. It is the modern answer to a very old problem: how do you let one material reach a whole family of textures without declaring a family of slots?

```hlsl
TEXTURE2D_ARRAY(_TexArray);   SAMPLER(sampler_TexArray);

half4 tex = SAMPLE_TEXTURE2D_ARRAY(_TexArray, sampler_TexArray, uv, sliceIndex);
```

---

### The third coordinate

A normal 2D sample takes a `float2` and returns a color. An array sample takes a `float2` **and a slice index** and returns the color from that slice. Every slice in the array is the same size and shares the mip chain and the sampler, so the slices behave like a battery of identical textures that live side by side in memory.

```hlsl
// Slice 0 is the first texture, slice 1 the next, and so on.
// A float slice index blends between the two nearest slices.
float  slice = _Slice;                    // or a per-object value
half4 tex = SAMPLE_TEXTURE2D_ARRAY(_TexArray, sampler_TexArray, uv, slice);
```

That float detail matters. Because the index is a floating point value, an index of 1.5 samples halfway between slice 1 and slice 2 and the hardware blends them. You can animate a slice with a fraction and get a smooth crossfade between two textures for free, which is a neat shortcut for the [Blending over Time](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Time/TimeBlending.md) chapter.

### When an array beats many slots

Three situations come up constantly. **Padding free atlases**: an atlas crams many textures into one big image and wastes space on the gaps, because a sample near an edge can bleed into a neighbor. Slices in an array are isolated, so you can pack edge to edge with zero bleeding and zero padding. **Material packs**: a grass system with ten blendable textures, or a character with a set of detail maps, binds one array and selects per object, instead of ten slots that every material variant must declare. **LOD and quality sets**: several resolutions of the same content in one resource, selected by one value.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Basics/TextureArrays/DA_Textures_Basics_TextureArrays_Figure_01.png" alt="Shader Story: Textures - Texture Arrays" title="Shader Story: Textures - Texture Arrays">
</p>

### What the author needs to know

The authoring side is the part that is not visible in code. An array is a fixed set of same sized images, usually authored as a folder of textures or a single stacked file, depending on the platform's import path. The slice order is the contract: your shader and your content pipeline must agree on which texture is slice 5. That is why the index is often passed from the object or a data table, not hard coded, so reordering the art does not require touching every shader.

The cost side is simple: an array is the memory of all its slices, because they are one allocation. Ten 512 by 512 slices cost the same as ten textures, plus the shared mip chain. You are not saving memory by using an array. You are saving **bindings, slots, and branching**, which is a different and often more valuable kind of saving.

---

### What the shader does

The shader samples an array of textures by a slice coordinate. Whole numbers switch textures, and fractions between them crossfade, so both the discrete and the continuous side of the slice are visible in one pass.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Basics/TextureArrays/DA_Textures_Basics_TextureArrays_Schematic_01.svg" alt="Shader Story: Textures: Texture Arrays - schematic" title="Shader Story: Textures: Texture Arrays - schematic">
</p>
<p align="center"><em>Illustrative schematic: Slice 0 to 3: whole numbers switch, fractions crossfade.</em></p>

---

### Unity URP Shader Code

One array, one slice value, one sample. The slider runs past 3 and wraps with `frac` so the demo loops smoothly.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/Textures/Basics/TextureArrays/TextureArrays"
{
    Properties
    {
        [NoScaleOffset] _TexArray("Texture Array (4 slices)", 2DArray) = "white" {}
        [MainColor] _BaseColor("Base Color", Color) = (1, 1, 1, 1)
        _Slice("Slice", Range(0, 3.999)) = 0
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

            TEXTURE2D_ARRAY(_TexArray);   SAMPLER(sampler_TexArray);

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
                float _Slice;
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
                float  slice = _Slice;
                half4 tex = SAMPLE_TEXTURE2D_ARRAY(_TexArray, sampler_TexArray, IN.uv, slice);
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

// Godot's shading language has no texture array type, so the slice is selected
// with a uv offset into a 2x2 atlas: each slice is one quadrant.
uniform sampler2D tex_array : source_color;
uniform vec4 base_color : source_color = vec4(1.0);
uniform float slice = 0.0;

void fragment() {
    float idx = floor(slice);
    vec2 base = vec2(idx == 0.0 || idx == 2.0 ? 0.0 : 0.5,
                      idx == 0.0 || idx == 1.0 ? 0.0 : 0.5);
    vec2 uv = base + UV * 0.5;
    vec4 tex = texture(tex_array, uv);
    COLOR = vec4(base_color.rgb * tex.rgb, base_color.a);
}
```

The property type `2DArray` tells the import system the slot expects an array, and the `[NoScaleOffset]` flag keeps tiling and offset out of a coordinate that is meant to be exact.

---

## 🔗 Related Chapters

[Sampling & Tinting](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/SamplingTinting.md) • [Blending over Time](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Time/TimeBlending.md) • [Cubemaps](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/Cubemaps.md)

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
