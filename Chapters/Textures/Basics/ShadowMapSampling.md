# Shader Story

## Textures: Shadow Map Sampling

> A shadow map is just a depth texture, and using it is just sampling it with a compare. This chapter is the texture side of shadowing. The theory, why it works and where the artifacts live, is in [Foundations: Shadow Mapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Foundations/ShadowMapping.md). Here you learn what the map looks like as data and how a sample against it produces a yes or no.

```hlsl
// The whole use, as texture operations:
float4 lightPos = TransformWorldToShadowCoord(positionWS);  // xy uv, z depth
half   compare  = SAMPLE_TEXTURE2D_SHADOW(_ShadowMap, sampler_ShadowMap,
                                          float3(lightPos.xy, lightPos.z - bias));
// hardware compare: 1.0 when lit, 0.0 when the stored depth wins
```

---

### What the map stores

The caster pass, the one that renders the scene from the light's eye, writes **depth** into a texture instead of color. So the shadow map, read as a texture, is a grayscale image where each texel is a distance: how far the nearest thing was from the light at that spot. A dark texel is close to the light, a bright one is far. On a depth texture the channel is a raw depth value, not a color, so it is linear data with no sRGB, same habit as [Normal Map Sampling](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/NormalMapSampling.md).

Sampling it is a two part question. First, where in the map am I, and that is a UV, found by projecting the fragment into the light's view. Second, how deep am I compared to what the map stored there, and that is the compare. Put together, a sample returns a number and your fragment's own depth in light space, and the difference decides lit or shadow.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Basics/ShadowMapSampling/DA_Textures_Basics_ShadowMapSampling_Figure_01.png" alt="Shader Story: Textures - Shadow Map Sampling" title="Shader Story: Textures - Shadow Map Sampling">
</p>

### The compare, and the bias you must keep

The compare reads: if my depth in light space is **less than** what the light stored, something is between me and the light, so I am in shadow. One subtlety ruins a naive version. A surface stores its own depth in the map, so it compares against itself, ties, and flickers between the two answers frame to frame. That is the acne from the foundations chapter, and on the sampling side its cure is a **bias**: subtract a tiny amount from the stored depth before the compare, so a surface at exactly its recorded depth reads as lit.

```hlsl
// Unity 6 runs the depth test in hardware, per sample, through the
// comparison sampler state: the result comes back as 1.0 or 0.0.
half  compare = SAMPLE_TEXTURE2D_SHADOW(_ShadowMap, sampler_ShadowMap,
                                         float3(lightPos.xy, lightPos.z - _Bias));
// 1.0 when your depth wins (lit), 0.0 when the stored depth is in front
```

The comparison sampler does that test in hardware: it returns 1.0 when your depth wins and 0.0 when the stored depth is in front of you, a ready made 0 to 1 attenuation you multiply into the light. The foundations chapter covers the full artifact family, including **peter-panning** when the bias gets too large.

### Soft edges: sampling a neighborhood

A single texel compare gives a hard edge, because the map is one depth sample per spot. Soft shadows, the **penumbra**, come from sampling a small patch of the map around your UV and averaging the answers. Three or five taps give a visible softening. A full percentage closer filter samples more, and the number of taps is the softness slider. The foundations chapter treats PCF as a light setting, and that is how most pipelines expose it, but the mechanism is exactly this: more samples, averaged, softer edge.

```hlsl
// A five tap cross, the cheap version of PCF:
half2 texel = 1.0 / _ShadowMapSize.xy;
half sum = 0;
sum += Compare(lightPos.xyz + texel * float2( 1,  1));
sum += Compare(lightPos.xyz + texel * float2(-1,  1));
sum += Compare(lightPos.xyz + texel * float2( 1, -1));
sum += Compare(lightPos.xyz + texel * float2(-1, -1));
sum += Compare(lightPos.xyz);
half shadow = sum / 5.0;
```

In a real project the pipeline hands you the finished attenuation, and you multiply. This chapter exists so that when the pipeline's result surprises you, you can read the surprise in the same vocabulary: a UV, a stored depth, a compare, a bias.

---

### What the shader does

The shader renders one caster and one receiver, sampling the shadow map with a compare and a bias property. The bias controls how much depth the receiver trusts, so the same scene can go from acne-ridden to clean by changing one value.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Basics/ShadowMapSampling/DA_Textures_Basics_ShadowMapSampling_Schematic_01.svg" alt="Shader Story: Textures: Shadow Map Sampling - schematic" title="Shader Story: Textures: Shadow Map Sampling - schematic">
</p>
<p align="center"><em>Illustrative schematic: Caster, receiver, and the depth map.</em></p>

---

### Unity URP Shader Code

The pipeline provides the shadow coordinate and the bias, and this pass does the compare by hand so you can see the texture side. A tap count slider runs it from one hard sample to a small PCF.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
// Shadow map sampling: reading the light's depth texture by hand.
//
// A shadow map is a depth buffer rendered from the light. Sampling it means
// transforming the current world position into light space, comparing the
// stored depth against your own distance, and biasing the result to fight
// acne. URP does all of this for you inside GetMainLight; this shader pulls
// the same data apart so each piece is visible: pipeline attenuation next to
// a manual compare with adjustable taps.
//
// Unity 6 / URP notes for real projects:
// - TransformWorldToShadowCoord returns float4: xyz are light space, xy the
//   shadow map UVs and z the receiver's depth for the comparison. w is a
//   placeholder (0 for cascades, 1 for screen space), never a depth. Both
//   halves come from one transform, never recompute them separately.
// - The shadow map is sampled through a comparison sampler state: the depth
//   test happens in hardware per tap and returns 1.0 lit / 0.0 shadowed,
//   exactly like URP's own filtered shadow functions do.
// - The manual path here is for learning and debugging. Shipping shaders
//   should use L.shadowAttenuation (or MainLightRealtimeShadow) so cascade
//   selection, soft shadows, and screen space shadows keep working.
// - _MainLightShadowmapSize gives the real resolution (xy is already 1/size);
//   hardcoding it breaks as soon as quality settings change.

Shader "DecompiledArt/Textures/Basics/ShadowMapSampling/ShadowMapSampling"
{
    Properties
    {
        [MainColor] _BaseColor("Base Color", Color) = (0.7, 0.7, 0.6, 1)
        // Flat ambient floor so shadowed areas stay readable in the scene view.
        _Ambient("Ambient", Range(0, 1)) = 0.2
        // Depth offset pushed toward the light. Too small gives acne (self
        // shadowing stripes), too large gives peter panning (shadows detach).
        _Bias("Bias", Range(0, 0.01)) = 0.001
        // 0 uses the pipeline result only; 1..4 add manual PCF style taps on
        // top for comparison. Integer property type keeps the count a true int.
        _Taps("PCF Taps", Integer) = 1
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
            // Lighting.hlsl brings GetMainLight and the Light struct; Shadows.hlsl
            // declares the shadow map texture, its comparison sampler and
            // _MainLightShadowmapSize.
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Shadows.hlsl"

            struct Attributes
            {
                float4 positionOS : POSITION;
                float3 normalOS   : NORMAL;
            };

            struct Varyings
            {
                float4 positionCS  : SV_POSITION;
                half3  normalWS    : TEXCOORD0;
                // Shadow coordinates are computed per vertex here for speed.
                // Per fragment (recomputing in Frag) is more accurate on large
                // triangles and is what shipping URP shaders do.
                float4 shadowCoord : TEXCOORD1;
            };

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                half  _Ambient;
                half  _Bias;
                int   _Taps;       // matches the Integer property type exactly
            CBUFFER_END

            Varyings Vert(Attributes IN)
            {
                Varyings OUT;
                // GetVertexPositionInputs gives clip and world position from a
                // single transform, cheaper than calling both helpers.
                VertexPositionInputs p = GetVertexPositionInputs(IN.positionOS.xyz);
                OUT.positionCS  = p.positionCS;
                OUT.normalWS    = TransformObjectToWorldNormal(IN.normalOS);
                OUT.shadowCoord = TransformWorldToShadowCoord(p.positionWS);
                return OUT;
            }

            half4 Frag(Varyings IN) : SV_Target
            {
                half3 n = normalize(IN.normalWS);
                // The shadow coordinate also selects the right cascade, which
                // is why it must be passed through as a full float4.
                Light L = GetMainLight(IN.shadowCoord);

                // What URP computed for us: 1 lit, 0 fully shadowed, softened
                // by whatever PCF or contact shadow settings the asset has.
                half pipelineShadow = L.shadowAttenuation;

                // The manual side of the lesson. The map stores the depth of the
                // nearest occluder seen from the light; shadowCoord.z is our own
                // depth at this point, and _Bias pushes it toward the light to
                // fight acne.
                float2  sUv   = IN.shadowCoord.xy;
                float   myD   = IN.shadowCoord.z - _Bias;
                half    sum   = 0;
                half    count = 1;
                // Unity's real shadow map resolution. In URP 17 the xy of
                // _MainLightShadowmapSize is already 1/width, 1/height, so it
                // is the texel size directly: no division, no zero guard.
                float2  texel = _MainLightShadowmapSize.xy;

                // Tap 0 is the center; taps 1..4 form a diagonal cross around
                // it. Averaging neighbors is PCF in its simplest form: it trades
                // sharpness for softer penumbras.
                for (int i = 0; i <= _Taps; i++)
                {
                    half2 o = (i == 0) ? half2(0, 0)
                                        : half2((i & 1) ? 1 : -1, (i & 2) ? 1 : -1);
                    // One hardware compare per tap: the comparison sampler state
                    // depth-tests myD against the stored occluder depth and
                    // returns 1.0 when this fragment is lit, 0.0 when an
                    // occluder sits in front of it. Averaging the taps is PCF
                    // in its simplest form.
                    half tap = SAMPLE_TEXTURE2D_SHADOW(_MainLightShadowmapTexture,
                                                       sampler_MainLightShadowmapTexture,
                                                       float3(sUv + (float2)o * texel, myD));
                    sum  += tap;
                    count += 1.0h;
                }
                // sum/count is already the lit fraction (1 = fully lit), the
                // same convention as the pipeline attenuation above.
                half manualShadow = sum / count;

                // step() blend instead of an if: no divergent branch, and the
                // property still reads as a clean on off switch in the inspector.
                // The cast keeps the comparison single precision homogeneous.
                half shadow = lerp(pipelineShadow, manualShadow, step(0.5h, (half)_Taps));
                half NdotL  = saturate(dot(n, L.direction));
                half3 color = _BaseColor.rgb * (L.color * NdotL * shadow + _Ambient);
                return half4(color, _BaseColor.a);
            }

            ENDHLSL
        }
    }

    FallBack Off
}
```

Toggle the taps at zero and above to flip between the pipeline's attenuation and the hand made compare, and nudge the bias to see acne form and fade.

---

## 🔗 Related Chapters

[Foundations: Shadow Mapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Foundations/ShadowMapping.md) • [Lambertian](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/Lambertian.md)

**Related functions:** [Step](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Step.md) • [Saturate](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/ClampSaturate.md)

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
