# Shader Story

## Textures: Manual Filtering

> The GPU filters textures for you, and usually that is all you want. But sometimes you want *partial* filtering: sharp in the middle, soft on the edges, or soft only where a mask says so. The trick is to stop trusting the sampler and do the filtering by hand, sampling the same texture at several UVs and averaging the answers.

```hlsl
// A hand made 3x3 blur, nine samples, one average:
float2 texel = 1.0 / _TexSize;
half3 sum = 0;
for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++)
        sum += SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, uv + texel * float2(x, y)).rgb;
half3 blurred = sum / 9.0;
```

---

### Why do it by hand at all

The hardware filter applies uniformly to the whole surface, because it only knows where one pixel is, not what the design wants. The moment the blur should vary *within* the surface, the sampler stops being enough and you take over. That is a very common "within": soft edges on a hard core, a defocused halo, a smudge that follows a mask, a texture that dissolves from the edges inward with a soft fringe.

Doing the filter manually means three things you control. The **radius**, how many texels away you sample, set by the size of one texel in UV space, which is `1 / textureSize`. The **shape**, a square neighborhood, a circle, a line in one direction, whatever the effect needs. And the **mix**, how much of the manual result you blend over the normal sample, which is where the mask comes in.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Basics/ManualFiltering/DA_Textures_Basics_ManualFiltering_Figure_01.png" alt="Shader Story: Textures - Manual Filtering" title="Shader Story: Textures - Manual Filtering">
</p>

### A concrete use: soften only part of a texture

The classic case is a texture with a hard painted border, or a decal that needs to sit on a surface without a crisp edge. Paint the region you want soft into a mask, sample the mask per pixel, and use it to blend the sharp sample with the manual blur:

```hlsl
half  mask   = SAMPLE_TEXTURE2D(_MaskTex, sampler_MaskTex, uv).r;
half3 sharp  = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, uv).rgb;
half3 blurred = ManualBlur(_MainTex, uv);          // the 3x3 average above
half3 color  = lerp(sharp, blurred, mask * _Strength);
```

Inside the mask the texture breathes and smears a little. Outside it stays crisp. One texture, two behaviors, decided per pixel.

### The cost is real, so pay it where it matters

A 3x3 blur is nine texture reads where one would do, and a larger radius costs the square of its size. Texture fetches are the budget item in a fragment shader, so manual filtering is a quality decision with a real price. Keep the radius small, keep the tap count low, and where possible apply the effect only where the mask is non zero, because a branch that the GPU skips over most of the surface is a fetch you never pay. For effects that need heavy blurring, the professional answer is usually a render pass that blurs a texture once, not a per pixel loop in every material that uses it.

---

### What the shader does

The shader applies a manual blur masked by a painted mask: the masked region gets the blur, the center stays sharp, and a strength property scales how far the softness reaches.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Basics/ManualFiltering/DA_Textures_Basics_ManualFiltering_Schematic_01.svg" alt="Shader Story: Textures: Manual Filtering - schematic" title="Shader Story: Textures: Manual Filtering - schematic">
</p>
<p align="center"><em>Illustrative schematic: Masked blur: edges soft, center sharp.</em></p>

---

### Try it live

> The blur runs by hand on every pixel: nine taps, one average, and the mask decides where it shows.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/Textures/Basics/ManualFiltering/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/ManualFiltering.js"></script>
-->
---

### Unity URP Shader Code

Sharp and manual blur, blended by a mask. Nine taps at one texel apart, radius and strength on the material.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
// Manual filtering: a hand made 3x3 box blur with a mask.
//
// Hardware bilinear filtering is free and should be your default. This shader
// exists to show what happens when you do the averaging yourself: nine taps,
// one divide, and a texel size that must match the imported texture or the
// kernel drifts across mip levels. Useful for stylized soft edges, custom
// blur kernels, and understanding why SAMPLE_TEXTURE2D costs what it costs.
//
// Unity 6 / URP notes for real projects:
// - _TexSize is a material property here on purpose. In a real project prefer
//   the built in _MainTex_TexelSize when using the standard naming, or pass
//   the size from C#. A wrong texel size shows up as an off center blur.
// - Nine texture reads per pixel is heavy on mobile. If this ships, consider
//   doing the blur once into a render texture instead of per fragment.
// - The loop unrolls at compile time because the bounds are constant, so the
//   branch cost you might fear from "for" loops does not apply here.

Shader "DecompiledArt/Textures/Basics/ManualFiltering/ManualFiltering"
{
    Properties
    {
        _MainTex("Texture", 2D) = "white" {}
        // White blurs everywhere, black keeps everything sharp. Paint the
        // mask to control where the blur is allowed to show through.
        _MaskTex("Blur Mask", 2D) = "white" {}
        [MainColor] _BaseColor("Base Color", Color) = (1, 1, 1, 1)
        // Must match the imported texture resolution in pixels, not meters
        // or UV units. Update it if you swap in a different size texture.
        _TexSize("Texture Size", Vector) = (256, 256, 0, 0)
        _Strength("Blur Strength", Range(0, 1)) = 1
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
            TEXTURE2D(_MaskTex);   SAMPLER(sampler_MaskTex);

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
                // Texel size stays float: it feeds UV offsets, and half
                // precision on small offsets causes visible pixel snapping.
                float2 _TexSize;
                half  _Strength;
            CBUFFER_END

            Varyings Vert(Attributes IN)
            {
                Varyings OUT;
                OUT.positionCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.uv = IN.uv;
                return OUT;
            }

            // One texel is one pixel of the source texture expressed in UV.
            // Offsetting by it moves exactly one tap per loop step.
            half3 ManualBlur(float2 uv)
            {
                float2 stepSize = 1.0 / _TexSize;
                half3 sum = 0;
                for (int y = -1; y <= 1; y++)
                    for (int x = -1; x <= 1; x++)
                        sum += SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, uv + stepSize * float2(x, y)).rgb;
                return sum / 9.0;   // box average: equal weight on all nine taps
            }

            half4 Frag(Varyings IN) : SV_Target
            {
                half  mask    = SAMPLE_TEXTURE2D(_MaskTex, sampler_MaskTex, IN.uv).r;
                half3 sharp   = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, IN.uv).rgb;
                half3 blurred = ManualBlur(IN.uv);
                // The mask gates the blend so artists can localize the effect.
                half3 color   = lerp(sharp, blurred, mask * _Strength);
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

uniform sampler2D main_tex : source_color;
uniform sampler2D mask_tex : source_color;
uniform vec4 base_color : source_color = vec4(1.0);
// Texel size stays float: it feeds UV offsets, and low precision on small
// offsets causes visible pixel snapping.
uniform vec2 tex_size = vec2(256.0, 256.0);
uniform float strength = 1.0;

vec3 manual_blur(vec2 uv) {
    vec2 step_size = 1.0 / tex_size;
    vec3 sum = vec3(0.0);
    for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
            sum += texture(main_tex, uv + step_size * vec2(float(x), float(y))).rgb;
        }
    }
    return sum / 9.0;
}

void fragment() {
    float mask = texture(mask_tex, UV).r;
    vec3 sharp = texture(main_tex, UV).rgb;
    vec3 blurred = manual_blur(UV);
    vec3 color = mix(sharp, blurred, mask * strength);
    COLOR = vec4(base_color.rgb * color, base_color.a);
}
```

---

## 🔗 Related Chapters

[Filtering & Mipmaps](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/FilteringMipmaps.md) • [Dissolve](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Time/Dissolve.md)

**Related functions:** [Lerp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Lerp.md) • [Clamp/Saturate](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/ClampSaturate.md)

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
