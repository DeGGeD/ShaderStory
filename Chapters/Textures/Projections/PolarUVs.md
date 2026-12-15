# Shader Story

## Textures: Polar UVs

> Most UVs are Cartesian, they think in right angles, so patterns built on them are grids and stripes. **Polar coordinates** change the question from "which row and column" to "how far, and at what angle", and the moment you answer in radius and angle, your patterns become rings, spokes, spirals, and radial ripples, all from the same two numbers.

```hlsl
float2 p  = uv - float2(0.5, 0.5);
float  r  = length(p) * 2.0;          // 0 at center, 1 at edge
float  a  = atan2(p.y, p.x);          // -PI..PI around the center
float2 polar = float2(r, a / PI + 0.5);
half4 tex = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, polar);
```

---

### From a square to a disk

A plain UV is a point in a square. To make it a point in a disk, you subtract the center to move the origin to the middle, and then you describe the same point in two new terms. The **radius** is the distance from the center, `length(p)`, and the **angle** is the direction you are facing from the center, `atan2(y, x)`. That is the entire conversion, two lines, and every radial effect in the shader world is some function of those two.

```hlsl
// The conversion, step by step:
float2 p   = uv - 0.5;              // center the square
float  r   = length(p) * 2.0;       // 0..1 across the disk
float  a   = atan2(p.y, p.x);       // the direction, in radians
```

The angle is the interesting one. `atan` returns radians from minus pi to pi, and because a full circle is 2 pi, you will usually normalize it to 0..1 with `a / (2.0 * PI) + 0.5` or use it raw with trigonometry. The angle wraps: just past pi it jumps to minus pi, the same direction, the left edge of the disk. That wrap is a feature, because a function like `sin(a * 8.0)` runs eight times around the circle and lands on itself, which is exactly the seamless radial repetition you want.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Projections/PolarUVs/DA_Textures_Projections_PolarUVs_Figure_01.png" alt="Shader Story: Textures - Polar UVs" title="Shader Story: Textures - Polar UVs">
</p>

### What falls out of it

The pleasant part of polar is how much comes for free. Concentric **rings** are `sin(r * N * PI)`, a function of radius only. Radial **spokes** are `sin(a * N)`, a function of angle only. A **spiral** is the sum, `sin(r * N1 * PI + a * N2)`, and it is the single most recognizable "this is procedural" look in shaders. Radial **ripples** add time to the radius term, and the ring system from [Ripplewaves](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Ripplewaves.md) is exactly this with an animated phase.

When you sample a texture with polar coordinates instead of the raw UV, you warp the texture into the disk: straight lines in the image become circles, and a grid becomes a polar rose. It is the UV equivalent of a lens, and it is one of the cheapest distortion effects there is, because the distortion is in the address, not in the pixels.

One caution, inherited from all position driven UVs: the disk fills the square unevenly. The corners of the square are outside the disk, so you either clip them with the radius, `r < 1.0`, or let the wrap mode decide what the corners show. The [Circle](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Circle.md) pattern chapter is the reference for the clipping side.

---

### What the shader does

The shader cycles through radius rings, angle spokes, spirals, and a polar-warped texture, with ring and spoke counts as properties. The spiral is the standout: turning one frequency up makes the whole thing read as a vortex.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Projections/PolarUVs/DA_Textures_Projections_PolarUVs_Schematic_01.svg" alt="Shader Story: Textures: Polar UVs - schematic" title="Shader Story: Textures: Polar UVs - schematic">
</p>
<p align="center"><em>Illustrative schematic: Rings, spokes, spirals: the spiral reads as a vortex.</em></p>

---

### Unity URP Shader Code

The polar conversion as the base, with a mode enum that picks which two functions of `(r, a)` to display.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
// Polar UVs: converting a square into a disk with radius and angle.
//
// Cartesian UVs (x across, y up) become polar coordinates (r outward, theta
// around). That single conversion powers radar sweeps, clock faces, magic circle
// VFX, and any effect that needs "distance from center" and "direction from
// center" as separate knobs. The modes below show the two coordinate axes used
// on their own and together.
//
// Unity 6 / URP notes for real projects:
// - atan2(y, x) is the two argument form; it covers all four quadrants. Plain
//   atan only takes one argument and returns -PI/2..PI/2, folding the pattern.
// - The angle wraps at the seam where theta crosses PI. Patterns that depend on
//   a continuous angle (spiral textures) show a visible cut there; masking with
//   a radial fade, as below, hides it for most stylized uses.
// - r runs 0..2 across the full square but only reaches 1 at the inscribed
//   circle. Multiply by 2 after length() if you want the disk edge to land on 1.

Shader "DecompiledArt/Textures/Projections/PolarUVs/PolarUVs"
{
    Properties
    {
        [MainColor] _BaseColor("Base Color", Color) = (0.3, 0.6, 1.0, 1)
        // Ring frequency for Rings and Spiral modes: bands per radius unit.
        _Rings("Rings", Range(1, 24)) = 8
        // Angular frequency for Spokes and Spiral modes: lobes around the circle.
        _Spokes("Spokes", Range(1, 24)) = 6
        [Enum(Rings,0,Spokes,1,Spiral,2,WarpedTexture,3)] _Mode("Mode", Float) = 2
        // Sampled in polar space by WarpedTexture mode: the texture wraps
        // around the disk instead of across it.
        _DetailTex("Texture (for WarpedTexture)", 2D) = "white" {}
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

            TEXTURE2D(_DetailTex);   SAMPLER(sampler_DetailTex);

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
                // Frequencies stay float: they multiply r and theta inside sin,
                // where half rounding shows as banding in the pattern.
                float _Rings;
                float _Spokes;
                half  _Mode;
            CBUFFER_END

            Varyings Vert(Attributes IN)
            {
                Varyings OUT;
                OUT.positionCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.uv = IN.uv;   // conversion happens per fragment: it is nonlinear
                return OUT;
            }

            half4 Frag(Varyings IN) : SV_Target
            {
                // Step 1: recentre so the disk pivot sits at UV (0.5, 0.5).
                float2 p = IN.uv - 0.5;
                // Step 2: radius, scaled so the inscribed circle edge is exactly 1.
                float  r = length(p) * 2.0;
                // Step 3: angle in radians, -PI..PI. atan2 covers all quadrants;
                // this value wraps at the seam behind the disk.
                float  a = atan2(p.y, p.x);

                // Each mode uses one polar axis (or both) as a wave source.
                half v = 0.0h;
                if (_Mode < 0.5h)
                    v = 0.5h + 0.5h * sin(r * _Rings * PI);        // rings: waves along radius
                else if (_Mode < 1.5h)
                    v = 0.5h + 0.5h * sin(a * _Spokes);            // spokes: waves around angle
                else if (_Mode < 2.5h)
                    // Spiral: both axes in one phase, so the wave winds outward.
                    v = 0.5h + 0.5h * sin(r * _Rings * PI + a * _Spokes);
                else
                    // Warped texture: sample it in polar space, r across and
                    // theta around, which wraps any image into a disk.
                    v = SAMPLE_TEXTURE2D(_DetailTex, sampler_DetailTex, float2(r, a / PI + 0.5)).r;

                // Clip everything outside the unit disk so the square's corners
                // do not render. The saturate ramp softens the rim slightly.
                half4 col = half4(v, v, v, 1.0h) * _BaseColor;
                return col * saturate(1.0 - r * 0.5) * step(r, 1.0);
            }

            ENDHLSL
        }
    }

    FallBack Off
}
```

---

## 🔗 Related Chapters

[Circle](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Circle.md) • [Ripplewaves](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Ripplewaves.md) • [Bulge UVs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/BulgeUVs.md)

**Related functions:** [Length](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Length.md) • [Sine/Cosine](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/SineCosine.md)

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
