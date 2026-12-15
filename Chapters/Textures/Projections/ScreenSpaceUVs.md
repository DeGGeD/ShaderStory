# Shader Story

## Textures: Screen-Space UVs

> Every UV so far has been attached to the surface: it moves with the mesh. A **screen space UV** is attached to the screen. It is the pixel's own address, derived from the clip space position, and it makes the texture behave like a layer of the image, not a coat on the object.

```hlsl
// Clip position, divided by the viewport, is a 0..1 screen point.
float2 screenUV = IN.positionCS.xy / _ScreenParams.xy;
```

---

### Deriving the coordinate

The clip space position is the vertex's address in the final image, and after the rasterizer it exists per pixel. Divide the x and y by the viewport size and you have a point in 0 to 1 that says where this pixel sits on screen. In URP the viewport size arrives as a built in called `_ScreenParams`, so the whole projection is a division:

```hlsl
float2 screenUV = IN.positionCS.xy / _ScreenParams.xy;
half4 tex = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, screenUV);
```

Two conventions to keep straight. Clip space y points up while screen images usually read from the top, so you will often flip with `1.0 - screenUV.y` depending on how the texture is authored. And the point can sit outside 0 to 1 for pixels that a large primitive covers but the viewport does not show, so the wrap mode matters here too, though for a screen sized texture you usually keep it in bounds and let the edges clamp.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Projections/ScreenSpaceUVs/DA_Textures_Projections_ScreenSpaceUVs_Figure_01.png" alt="Shader Story: Textures - Screen Space UVs" title="Shader Story: Textures - Screen Space UVs">
</p>

### Why you would want a surface to read the screen

The first use is **screen aligned pattern**: a texture that is the same size as the window, like a vignette, a scanline field, or a subtle grain, sampled from a real texture instead of pure math. The pattern does not rotate or stretch with the object, because it is not on the object. Turn the object and the pattern holds its place on screen, which is exactly the behavior you want for a HUD like overlay painted onto a 3D object, and the opposite of what you want for a decal, which is a useful distinction to have.

The second use is **screen space distortion**: read the screen position, perturb it, and sample a texture at the perturbed spot to make ripples, heat haze, and liquid effects on a mesh. The perturbation is the interesting part, and any 2D warp from this category, bulge, swirl, parallax, works in screen space just as well as in UV space, with the difference that screen space warps are resolution stable by construction, they are defined in pixels, not in whatever scale the UVs happened to have.

The trade to keep in mind: a screen space UV ignores the mesh's own geometry, so a curved surface samples the texture through its flat projection. Details that should wrap around a corner do not, because the coordinate never knew the corner was there. Screen space is for effects that belong to the *view*, not to the *object*, and the moment you want the pattern to live on the surface, you are back in surface UVs.

---

### What the shader does

The shader samples a window-sized texture in screen space, so the pattern stays put while the object turns. A toggle adds a screen-space ripple that wobbles the sampled point over time.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Projections/ScreenSpaceUVs/DA_Textures_Projections_ScreenSpaceUVs_Schematic_01.svg" alt="Shader Story: Textures: Screen-Space UVs - schematic" title="Shader Story: Textures: Screen-Space UVs - schematic">
</p>
<p align="center"><em>Illustrative schematic: The pattern stays put while the object turns.</em></p>

---

### Unity URP Shader Code

Clip position to screen UV, one division, and a ripple that bends the sample point.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
// Screen space UVs: sampling a texture by where the pixel lands on screen.
//
// Instead of asking "which texel of the mesh am I", screen space projection
// asks "where is this pixel in the viewport" and samples with that. The result
// sticks to the glass: camera motion slides the pattern across the surface,
// which is how scanlines, CRT effects, projected UI, and cheap fake reflections
// are built.
//
// Unity 6 / URP notes for real projects:
// - Use GetNormalizedScreenSpaceUV(positionCS), not positionCS.xy divided by
//   _ScreenParams. At fragment time positionCS holds interpolated NDC values in
//   -1..1, so the naive division lands near zero and the sample never moves.
//   The helper does the perspective divide and the 0..1 remap for you.
// - Screen space UVs break under TAA and dynamic resolution: the pattern jitters
//   with subpixel camera motion. That is inherent to the technique, not a bug
//   to fix in shader code.
// - This samples a texture, it does not read the backbuffer. True screen effects
//   need a copy of the previous frame's color target (URP's _CameraOpaqueTexture
//   or a custom pass), which is a different conversation with your render graph.

Shader "DecompiledArt/Textures/Projections/ScreenSpaceUVs/ScreenSpaceUVs"
{
    Properties
    {
        // The texture projected onto surfaces by screen position. Repeat wrap
        // recommended if you add ripple offsets that push UVs past the edges.
        _MainTex("Screen Texture", 2D) = "white" {}
        [MainColor] _BaseColor("Base Color", Color) = (1, 1, 1, 1)
        // Amplitude of the demo ripple in UV units. Keep it small; large values
        // sample far outside the intended region and look broken.
        _RippleStrength("Ripple Strength", Range(0, 0.05)) = 0
        _RippleSpeed("Ripple Speed", Range(0, 4)) = 1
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
                // No UV attribute needed: the screen position is the coordinate.
                float4 positionOS : POSITION;
            };

            struct Varyings
            {
                // Clip space position interpolates to NDC across the triangle,
                // which is exactly what the screen UV helper expects.
                float4 positionCS : SV_POSITION;
            };

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                half  _RippleStrength;
                half  _RippleSpeed;
            CBUFFER_END

            Varyings Vert(Attributes IN)
            {
                Varyings OUT;
                OUT.positionCS = TransformObjectToHClip(IN.positionOS.xyz);
                return OUT;
            }

            half4 Frag(Varyings IN) : SV_Target
            {
                // Correct screen UV: perspective divide plus remap to 0..1, with
                // the y axis already flipped for texture space. Do not hand roll
                // this from positionCS.xy; see the header notes.
                float2 uv = GetNormalizedScreenSpaceUV(IN.positionCS);

                // A gentle ripple centered on the screen, purely to show that
                // the coordinate is live and view dependent.
                float2 c = uv - 0.5;
                float d = length(c);
                uv += c * _RippleStrength * sin(d * 40.0 - _Time.y * _RippleSpeed * 4.0);

                half4 tex = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, uv);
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

uniform sampler2D screen_tex : source_color;
uniform vec4 base_color : source_color = vec4(1.0);
// Amplitude of the demo ripple in UV units.
uniform float ripple_strength = 0.0;
uniform float ripple_speed = 1.0;

void fragment() {
    vec2 uv = SCREEN_UV;
    vec2 aspect = vec2(1.0, 1.0);

    vec2 c = uv - 0.5;
    float d = length(c);
    uv += c * ripple_strength * sin(d * 40.0 - TIME * ripple_speed * 4.0);

    vec4 tex = texture(screen_tex, uv);
    COLOR = vec4(base_color.rgb * tex.rgb, base_color.a);
}
```

---

## 🔗 Related Chapters

[Tri-Planar UVs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/TriPlanar.md) • [Parallax Mapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/ParallaxMapping.md)

**Related functions:** [Remap](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Remap.md) • [Length](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Length.md)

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
