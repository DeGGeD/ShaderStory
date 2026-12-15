# Shader Story

## Textures: Sprite-Space UVs

> A **sprite** is a small piece of geometry whose whole job is to display a texture, and a sprite's UVs should describe the *sprite*, not the mesh it happens to be built from. **Sprite space UVs** are UVs that run from 0 to 1 across the sprite's own bounds no matter what the source mesh looks like, which is what lets one quad show exactly the frame of an atlas it is assigned.

```hlsl
// The sprite fills the texture: local position, normalized to the sprite size.
float2 uv = IN.positionOS.xy / _SpriteSize;
half4 tex = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, uv);
```

---

### The problem with trusting the mesh

Take a quad from a model, or a plane with UVs painted for a ground decal, and put a character sprite texture on it. The texture lands wherever the mesh's UVs say, which is usually not "the whole sprite, corner to corner". The sprite gets cropped, stretched, or shifted, because the mesh and the texture disagree about who owns the coordinate.

Sprite space inverts that. The coordinate is derived from the **local position** of the vertex, divided by the sprite's size, so the four corners of the geometry are exactly 0,0 and 1,1 and the texture fills it completely. The mesh's painted UVs are simply ignored for this purpose.

```hlsl
// A 2x1 unit quad maps to the full texture either way it is stretched:
float2 uv = IN.positionOS.xy / _SpriteSize;
```

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Projections/SpriteSpaceUVs/DA_Textures_Projections_SpriteSpaceUVs_Figure_01.png" alt="Shader Story: Textures - Sprite Space UVs" title="Shader Story: Textures - Sprite Space UVs">
</p>

### Atlas frames and the second use

The same idea scales to **atlases**, which is where sprites live in practice. An atlas is one big texture holding many small frames, and each frame is a sub rectangle of it: a `float4` of min and max in texture space. Sprite space UVs then remap the sprite's 0 to 1 bounds onto that frame rectangle:

```hlsl
// _FrameRect: x = minU, y = minV, z = width, w = height, in 0..1
float2 uv = _FrameRect.xy + IN.positionOS.xy / _SpriteSize * _FrameRect.zw;
```

The sprite's geometry owns the 0 to 1, and the material supplies the rectangle, so the same quad asset can show any frame in the atlas by changing one property. This is the exact mechanism every 2D sprite renderer uses under the hood, whether the engine calls it a sprite, a decal, or a quad, and it is why a 2D game can ship thousands of frames in a handful of textures.

The boundary of the technique is the same as everywhere: it is a flat surface trick. The moment the quad bends, the sprite space assumption, that the geometry is a flat window onto the texture, stops being true, and you want a real 3D mapping instead.

---

### What the shader does

The shader has three modes on a toggle: mesh UVs, sprite space (the texture fills the quad exactly), and atlas frame mode, where a frame index picks the sub-rectangle and the same quad becomes a different character of a sprite sheet.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Projections/SpriteSpaceUVs/DA_Textures_Projections_SpriteSpaceUVs_Schematic_01.svg" alt="Shader Story: Textures: Sprite-Space UVs - schematic" title="Shader Story: Textures: Sprite-Space UVs - schematic">
</p>
<p align="center"><em>Illustrative schematic: Mesh UVs, sprite space, atlas frame.</em></p>

---

### Unity URP Shader Code

Local position normalized to the sprite size, with an optional frame rectangle for atlas work.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
// Sprite space UVs: mapping a texture by local position instead of mesh UVs.
//
// When a quad is stretched at runtime, its mesh UVs still say 0..1 and the
// texture stretches with it. Deriving UVs from local vertex position divided by
// the sprite size keeps one texel ratio regardless of stretch, which matters
// for health bars, UI panels, and any sprite resized in code. The atlas frame
// mode then remaps that normalized coordinate into a sub rectangle of a packed
// texture.
//
// Unity 6 / URP notes for real projects:
// - _SpriteSize must match the quad's local bounds (a 2x1 unit quad by default
//   in Unity). If you change mesh size at runtime, update it from C# or the
//   mapping drifts.
// - The atlas frame rect is set per sprite sheet layout; drive it through a
//   MaterialPropertyBlock so one material serves every frame without spawning
//   material instances (each instance breaks batching).
// - Premultiply blend state here matches URP's default sprite behavior. If your
//   art pipeline uses straight alpha, switch to Blend SrcAlpha OneMinusSrcAlpha
//   and drop the premultiply in Frag.

Shader "DecompiledArt/Textures/Projections/SpriteSpaceUVs/SpriteSpaceUVs"
{
    Properties
    {
        // Full texture or a packed atlas; the mode decides how it is read.
        _MainTex("Texture or Atlas", 2D) = "white" {}
        [MainColor] _BaseColor("Base Color", Color) = (1, 1, 1, 1)
        // Local space size of the quad: a standard Unity quad is 2x1 units
        // centered on the origin, which is why this defaults to (2, 1).
        _SpriteSize("Sprite Size (local units)", Vector) = (2, 1, 0, 0)
        [Enum(MeshUVs,0,SpriteSpace,1,AtlasFrame,2)] _Mode("Mode", Float) = 1
        // Atlas sub rectangle: x and y are the min corner in 0..1 texture
        // space, z and w are width and height. Set per frame from C#.
        _FrameRect("Frame Rect (minU, minV, w, h)", Vector) = (0, 0, 0.25, 0.5)
    }

    SubShader
    {
        Tags { "RenderType" = "Transparent" "RenderPipeline" = "UniversalPipeline" "Queue" = "Transparent" }
        Cull Off   // sprites are frequently seen from behind in world space UI

        Pass
        {
            Name "ForwardOnly"
            Tags { "LightMode" = "UniversalForward" }
            Blend One OneMinusSrcAlpha   // premultiplied alpha, matches URP sprite defaults
            ZWrite Off                   // transparent queue convention

            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            TEXTURE2D(_MainTex);   SAMPLER(sampler_MainTex);

            struct Attributes
            {
                float4 positionOS : POSITION;
                float2 uv         : TEXCOORD0;   // kept for MeshUVs mode comparison
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float2 uv         : TEXCOORD0;   // mesh UVs
                float2 uvSprite   : TEXCOORD1;   // position derived, normalized to the quad
            };

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                // Sprite size and frame rect stay float: they divide positions
                // and scale atlas coordinates where rounding is visible.
                float2 _SpriteSize;
                half  _Mode;
                float4 _FrameRect;
            CBUFFER_END

            Varyings Vert(Attributes IN)
            {
                Varyings OUT;
                OUT.positionCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.uv        = IN.uv;
                // Position derived UV: local xy over the quad size gives 0..1
                // across the sprite no matter how it is stretched later.
                OUT.uvSprite  = IN.positionOS.xy / _SpriteSize;
                return OUT;
            }

            half4 Frag(Varyings IN) : SV_Target
            {
                float2 uv = IN.uv;   // default: plain mesh UVs
                if (_Mode > 0.5h && _Mode < 1.5h)
                    uv = IN.uvSprite;                       // stretch invariant mapping
                else if (_Mode >= 1.5h)
                    // Remap the normalized sprite coordinate into one atlas frame:
                    // offset to the frame corner, then scale by the frame size.
                    uv = _FrameRect.xy + IN.uvSprite * _FrameRect.zw;

                half4 tex = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, uv);
                // Premultiply for the blend state above: rgb carries alpha too.
                float a = tex.a * _BaseColor.a;
                return half4(_BaseColor.rgb * tex.rgb * a, a);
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
// Local space size of the quad: the mesh is 2x1 units centered on the origin.
uniform vec2 sprite_size = vec2(2.0, 1.0);
// 0 = MeshUVs, 1 = SpriteSpace, 2 = AtlasFrame.
uniform int mode = 1;
// Atlas sub rectangle: x and y are the min corner, z and w the size.
uniform vec4 frame_rect = vec4(0.0, 0.0, 0.25, 0.5);

void fragment() {
    vec2 uv = UV;
    if (mode == 1) {
        // Stretch invariant mapping: local position over the quad size.
        uv = VERTEX.xy / sprite_size * 0.5 + 0.5;
    } else if (mode == 2) {
        // Remap the normalized sprite coordinate into one atlas frame.
        uv = frame_rect.xy + VERTEX.xy / sprite_size * frame_rect.zw;
    }

    vec4 tex = texture(main_tex, uv);
    // Premultiply for the blend state: rgb carries alpha too.
    float a = tex.a * base_color.a;
    COLOR = vec4(base_color.rgb * tex.rgb * a, a);
}
```

---

## 🔗 Related Chapters

[Billboarding](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/Billboarding.md) • [Basic UVs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/BasicUVs.md)

**Related functions:** [Remap](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Remap.md)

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
