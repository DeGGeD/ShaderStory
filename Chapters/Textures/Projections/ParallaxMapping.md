# Shader Story

## Textures: Parallax Mapping

> A flat texture looks flat, and the eye knows it. **Parallax mapping** is the trick that makes a flat surface read as deep: it uses a height map to shift the UVs along the view direction before sampling, so the details appear to lean toward and away from the camera as you move; the plane stays one quad and the surface gains the *look* of bumps and recesses.

```hlsl
// The whole effect in three lines:
float  h   = SAMPLE_TEXTURE2D(_HeightMap, s, uv).r;
float2 off = h * _Parallax * viewDirT.xy / max(viewDirT.z, 0.1);
float2 uvOut = uv + off;
```

---

### The optical effect, used in reverse

Parallax is a real effect: when you move, near things move fast and far things move slow. Look through a window and the frame slides while the distant view barely does. Parallax mapping runs the illusion backwards, from the image to the depth. The shader takes the **view direction** into the surface's **tangent space**, so it knows which way "toward the viewer" is across the texture, and it shifts the sampling UV in the opposite direction, scaled by a **height map**. High places shift one way, low places the other, and to the eye the texture has volume.

The tangent space detail is load bearing, and it is the reason this technique lives in the same neighborhood as [Normal Maps](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Foundations/NormalMaps.md). The view direction has to be expressed in the frame where the texture lives, the frame built from the mesh's tangent, bitangent, and normal, or the shift points the wrong way and the surface appears to sink instead of rise.

```hlsl
// View direction, carried into the texture's own frame. Unity 6's Metal
// compiler wants mul(), not the matrix-times-vector operator form.
float3 viewDirT = mul(TBN, normalize(GetWorldSpaceViewDir(positionWS)));
```

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Projections/ParallaxMapping/DA_Textures_Projections_ParallaxMapping_Figure_01.png" alt="Shader Story: Textures - Parallax Mapping" title="Shader Story: Textures - Parallax Mapping">
</p>

### The single step, and its honest limit

The basic version, a **single step**, does one shift and one sample: read the height at the UV, push the UV by that height times the view direction, sample the color at the pushed spot. It is cheap, one extra texture read, and it reads as depth at moderate angles. Its limit is the steep ones. At a grazing view the true ray into the surface travels a long way across the texture, and a single step does not follow that travel, so the effect under plays and can slide the sample off the edge of the geometry, the classic artifact of the cheap version.

The upgraded version is **parallax occlusion mapping**, a small loop: march the height in steps along the view direction, each step asking "is the height here still above my ray?", until it finds where the ray crosses the surface, then sample there. Eight steps is a common budget, and the result holds up at angles the single step gives up on. The loop is the cost, and the loop is the point: parallax quality is bought in samples, exactly like [manual filtering](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/ManualFiltering.md) buys blur in samples, and the same discipline applies, use the cheap version where the angles are kind and the loop where they are not.

The height map is just a grayscale texture, linear, no sRGB, same data texture habit as [Normal Map Sampling](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/NormalMapSampling.md). And because the UV has moved, everything that should stay glued to the surface, the color, the normal map, gets the moved UV, which is the small detail that makes the depth read as real: the bump and its shading move together.

---

### What the shader does

The shader applies parallax mapping to a bumpy texture on a flat plane, with a single-step mode and a stepped mode on a toggle. The head-on view is almost identical between the two, which is the point of the cheap one; at grazing angles the single step smears and clips while the stepped version keeps its volume.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Projections/ParallaxMapping/DA_Textures_Projections_ParallaxMapping_Schematic_01.svg" alt="Shader Story: Textures: Parallax Mapping - schematic" title="Shader Story: Textures: Parallax Mapping - schematic">
</p>
<p align="center"><em>Illustrative schematic: One step vs eight steps; the cheap one smears at grazing angles.</em></p>

---

### Unity URP Shader Code

Single step by default, with a stepped mode that runs a short march, and a height map that drives everything.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
// Parallax mapping: shifting the sample along the view by surface height.
//
// Parallax occlusion fakes real depth on a flat surface. A height map says how
// far each texel sits above the base plane; the view direction says where you
// are looking from; combining them shifts the color sample so bricks and cobbles
// slide against each other as the camera moves. Single step mode is nearly free
// and reads well at moderate angles; stepped (parallax occlusion) mode marches
// along the ray for correct occlusion at a much higher cost.
//
// Unity 6 / URP notes for real projects:
// - The height map must be imported as linear data, not sRGB color. A decoded
//   height curve changes the depth profile and makes offsets wrong in ways that
//   look like lighting bugs.
// - viewDirT.z approaches zero at grazing angles and the offset formula divides
//   by it; the max(z, 0.1) clamp below is not optional, it prevents UV explosions
//   at silhouette edges.
// - Stepped mode's sample count is a quality knob: 8 to 16 steps is the usual
//   shipping range on desktop, 4 to 8 on mobile. Consider parallax occlusion
//   with early out only behind a keyword so low end tiers compile it away.
// - Clamp the marched UV back into 0..1 (done below) or Repeat wrap will show
//   neighboring tiles sliding across the surface.

Shader "DecompiledArt/Textures/Projections/ParallaxMapping/ParallaxMapping"
{
    Properties
    {
        _MainTex("Color Texture", 2D) = "white" {}
        // Linear data texture: red channel is height, 0 deep and 1 high.
        _HeightMap("Height Map (linear)", 2D) = "bump" {}
        [MainColor] _BaseColor("Base Color", Color) = (1, 1, 1, 1)
        // Depth of the fake relief in UV shifted units. Above ~0.15 the effect
        // starts tearing visibly in single step mode.
        _Parallax("Parallax Height", Range(0, 0.3)) = 0.1
        [Enum(SingleStep,0,Stepped,1)] _Mode("Mode", Float) = 0
        // March iterations for Stepped mode. Integer property type keeps the
        // count a true int; more steps means more accurate occlusion and more
        // texture reads per pixel.
        _Steps("Steps (Stepped mode)", Integer) = 8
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

            TEXTURE2D(_MainTex);     SAMPLER(sampler_MainTex);
            TEXTURE2D(_HeightMap);   SAMPLER(sampler_HeightMap);

            struct Attributes
            {
                float4 positionOS : POSITION;
                float3 normalOS   : NORMAL;
                float4 tangentOS  : TANGENT;   // needed for the view direction in surface frame
                float2 uv         : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionCS  : SV_POSITION;
                float3 positionWS  : TEXCOORD0;
                half3  normalWS    : TEXCOORD1;   // TBN basis in world space
                half3  tangentWS   : TEXCOORD2;
                half3  bitangentWS : TEXCOORD3;
                float2 uv          : TEXCOORD4;
            };

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                // Parallax height stays float: it scales the offset that gets
                // added to UVs, and half rounding shows as stair steps.
                float _Parallax;
                half  _Mode;
                int   _Steps;      // matches the Integer property type exactly
            CBUFFER_END

            Varyings Vert(Attributes IN)
            {
                Varyings OUT;
                VertexPositionInputs p = GetVertexPositionInputs(IN.positionOS.xyz);
                OUT.positionCS  = p.positionCS;
                OUT.positionWS  = p.positionWS;
                OUT.uv          = IN.uv;

                // Full TBN from one helper call, winding safe on mirrored meshes.
                VertexNormalInputs n = GetVertexNormalInputs(IN.normalOS, IN.tangentOS);
                OUT.normalWS    = n.normalWS;
                OUT.tangentWS   = n.tangentWS;
                OUT.bitangentWS = n.bitangentWS;
                return OUT;
            }

            half4 Frag(Varyings IN) : SV_Target
            {
                // View direction in the surface's tangent frame: xy slide across
                // the surface, z measures how head on we are looking. Unity 6's
                // Metal compiler rejects the matrix-times-vector operator form
                // with "type mismatch", so use the explicit mul() intrinsic
                // instead; it is also the portable spelling.
                float3 viewDirWS = normalize(GetWorldSpaceViewDir(IN.positionWS));
                float3x3 TBN = float3x3(IN.tangentWS, IN.bitangentWS, IN.normalWS);
                float3 viewDirT = mul(TBN, viewDirWS);

                float2 uv = IN.uv;
                if (_Mode < 0.5h)
                {
                    // Single step: read height once and shift the sample by a
                    // fraction of it along the view. Cheap, but tall features
                    // never occlude anything.
                    float h = SAMPLE_TEXTURE2D(_HeightMap, sampler_HeightMap, uv).r;
                    // The z clamp is load bearing at grazing angles: without it
                    // the offset blows up near silhouettes.
                    uv += (viewDirT.xy / max(viewDirT.z, 0.1)) * h * _Parallax;
                }
                else
                {
                    // Stepped mode marches from the surface toward the eye and
                    // keeps the last candidate that still sits above the height
                    // ramp. This is what makes deep relief occlude correctly.
                    float stepSize = _Parallax / _Steps;
                    float h = SAMPLE_TEXTURE2D(_HeightMap, sampler_HeightMap, uv).r;
                    for (float i = 1.0; i <= _Steps; i++)
                    {
                        float2 candidate = uv - (viewDirT.xy / max(viewDirT.z, 0.1)) * stepSize * i;
                        // The ramp test is a heuristic: as the march climbs, the
                        // height it must beat shrinks, which approximates the ray
                        // crossing the relief. Exact intersection needs more math
                        // per step than most projects want to pay.
                        float  hNext = SAMPLE_TEXTURE2D(_HeightMap, sampler_HeightMap, candidate).r;
                        if (hNext < h * (1.0 - i / _Steps) * 0.5)
                            uv = candidate;
                    }
                }

                // The march can leave the island; clamp keeps neighboring tiles
                // from sliding in when Repeat wrap is on.
                uv = clamp(uv, 0.0, 1.0);
                half3 color = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, uv).rgb;
                return half4(_BaseColor.rgb * color, _BaseColor.a);
            }

            ENDHLSL
        }
    }

    FallBack Off
}
```

The clamp at the end is the guard against the one failure the eye catches first, the sample sliding off the edge of the texture at a hard angle.

---

## 🔗 Related Chapters

[Foundations: Normal Maps](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Foundations/NormalMaps.md) • [Normal Map Sampling](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/NormalMapSampling.md) • [Interior Mapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/InteriorMapping.md)

**Related functions:** [Clamp/Saturate](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/ClampSaturate.md) • [Normalize](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Normalize.md)

---

## ❤️ Support Shader Story

If this article helped you, consider supporting the project on Patreon: you'll get access to the related source files and reference cheat-sheets.

<p align="center">
  <a href="https://www.patreon.com/decompiled_art" target="_blank">
    <img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Github/ShaderStory_Github_Patreon.jpg" alt="DecompiledArt on Patreon">
  </a>
  <a href="https://www.buymeacoffee.com/shaderstory" target="_blank">
    <img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Github/ShaderStory_Github_BuyMeACoffee.png" alt="DecompiledArt on Buy Me a Coffee">
  </a>
</p>

Your support helps keep this library open and free for everyone.
