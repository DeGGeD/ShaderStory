# Shader Story

## Textures: Basic UVs

> A UV is not a texture but an address: two numbers that say which texel belongs to this point on the mesh, and the mesh stores them per vertex, packed into a single four-component float.

```hlsl
float4 uv : TEXCOORD0;   // .xy is UV set 0, .zw is UV set 1
```

---

### The attribute is a float4, and that matters

When you declare a UV attribute in the vertex stage, you declare a **float4**, not a float2. The GPU gives you four numbers per vertex, and the first two, `.xy`, are the UV set the artist painted for the main texture. The last two, `.zw`, are a **second UV set** in the same slot, the one artists use for lightmaps, trims, or a detail texture.

```hlsl
float2 uv0 = IN.uv.xy;   // main set
float2 uv1 = IN.uv.zw;   // second set, same attribute
```

This packing is why one TEXCOORD slot can feed two independent textures without adding a vertex attribute. The same idea scales: a third set rides on `TEXCOORD1`, and so on. Each set is its own little map of the surface, and each one answers the question "where does this point live on *that* texture."

### The 0 to 1 convention

By convention, UVs run from zero to one, with the origin at the lower left of the texture. That means a correctly mapped mesh has every UV inside the unit square, and a sample at `(0.5, 0.5)` hits the middle of the texture regardless of how big the mesh is in the world. This is what makes textures resolution independent in the first place: the mesh stores *fractions* of a texture, not pixel counts.

Two consequences follow. First, UVs can sit exactly on the edges, and what happens there is controlled by the texture's wrap mode, which is covered in [Filtering & Mipmaps](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/FilteringMipmaps.md). Second, because the square is a fraction of a texture, you can deliberately go outside it. Push UVs past 1.0 with a Repeat wrap mode and the texture tiles, which is the entire basis of tiling and is the next chapter.

UVs are also a convenient place to **hide data**, for the same reason vertex color is. A second UV set can carry an authored mask, a per-vertex weight, or a packed parameter, because the pipeline already interpolates it across the triangle for free. The mesh data chapter covers that trick in more detail: [Mesh Data](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Foundations/MeshData.md).

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Basics/BasicUVs/DA_Textures_Basics_BasicUVs_Figure_01.png" alt="Shader Story: Textures - Basic UVs" title="Shader Story: Textures - Basic UVs">
</p>

---

### What the shader does

The shader reads the mesh's two UV sets. The enum isolates the first set (main UVs) or the second (.zw), so the same mesh shows two texture questions at once.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Basics/BasicUVs/DA_Textures_Basics_BasicUVs_Schematic_01.svg" alt="Shader Story: Textures: Basic UVs - schematic" title="Shader Story: Textures: Basic UVs - schematic">
</p>
<p align="center"><em>Illustrative schematic: Two UV sets on one mesh.</em></p>

---

### Unity URP Shader Code

One mesh, two UV sets, one toggle. The vertex stage unpacks the float4 into the pair you asked for, and the fragment stage samples a texture with it.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/Textures/Basics/BasicUVs/BasicUVs"
{
    Properties
    {
        [Enum(UV0,0,UV1,1)] _UvSet("UV Set", Float) = 0
        _Tex("Texture", 2D) = "white" {}
        [MainColor] _BaseColor("Base Color", Color) = (1, 1, 1, 1)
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

            TEXTURE2D(_Tex);   SAMPLER(sampler_Tex);

            struct Attributes
            {
                float4 positionOS : POSITION;
                float4 uv         : TEXCOORD0;   // .xy is set 0, .zw is set 1
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float2 uv         : TEXCOORD0;
            };

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                half  _UvSet;
            CBUFFER_END

            Varyings Vert(Attributes IN)
            {
                Varyings OUT;
                OUT.positionCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.uv = (_UvSet < 0.5h) ? IN.uv.xy : IN.uv.zw;
                return OUT;
            }

            half4 Frag(Varyings IN) : SV_Target
            {
                half4 tex = SAMPLE_TEXTURE2D(_Tex, sampler_Tex, IN.uv);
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

uniform sampler2D tex : source_color;
uniform vec4 base_color : source_color = vec4(1.0);
// Godot canvas_item exposes a single UV set; the Unity version packed two UV
// sets into the vertex color. Here the toggle picks between the mesh UV and a
// mirrored copy, which is the closest 2D equivalent of "the other UV set".
uniform bool use_uv2 = false;

void fragment() {
    vec2 uv = use_uv2 ? vec2(1.0) - UV : UV;
    vec4 tex_sample = texture(tex, uv);
    COLOR = vec4(base_color.rgb * tex_sample.rgb, base_color.a);
}
```

---

## 🔗 Related Chapters

[Sampling & Tinting](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/SamplingTinting.md) • [Tiling & Offset](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/TilingOffset.md) • [Mesh Data](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Foundations/MeshData.md)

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
