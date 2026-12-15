# Shader Story

## Vertex Animation: Normals (Shipping)

> Vertex displacement changes the surface, but the normals you imported describe the *bind pose*. Subtle leaf flutter can be perfectly fine on art-directed normals, often bent, averaged, or biased at import for a broader canopy response, and a physically "correct" reconstruction can make a stylized asset look *worse*. But strong deformation (broad bends, large pivots, waves) detaches specular lobes and reflections from the shape, and *that* you must repair.

> **Match the visual goal, not the math by default.** This is a per-asset decision: keep, bend, bias, blend, or reconstruct, driven by the lighting intent of the asset, not by a default.

```hlsl
float3 N = normalize(lerp(originalNormalWS, reconstructedNormalWS, _NormalBlend));
```

---

### The decision ladder

For each asset, the question is *what should the lighting do when the surface moves?* Five answers, in order of effort:

1. **Keep**: the imported normal, unchanged. Correct enough for subtle flutter on art-directed normals; zero cost.
2. **Bend / bias**: a fixed directional adjustment (e.g. bias toward the average canopy direction). Cheap artist control for stylized assets where "correct" reads wrong.
3. **Blend**: `lerp(original, reconstructed, strength)`. The production workhorse: partial repair keeps the art direction while fixing the worst of the detachment. The strength is an *artistic* knob, not a correctness knob.
4. **Reconstruct**: rebuild the normal from the displaced surface (finite-difference, height-field, or analytic; the methods themselves live in [Normals Reconstruction](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Patterns/NormalsReconstruction.md)).
5. **Layer detail on top**: a normal map for micro-detail, riding on the repaired large form, re-orthonormalized against it.

The practical split: **large motion from geometry, small detail from shading.** And because the normal is a *consumer* of the displaced position, whatever decision you make must apply to every pass that lights or shades the surface. The [Pass Consistency](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Shipping/PassConsistency.md) contract extends to normals, not just positions.

---

### Visual demo
The same deformed mesh under different normal strategies: original, bent, and reconstructed. Watch the specular lobes and reflections decide whether the shading reads as art-directed or detached; the blend knob is where the decision actually lives.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/Shipping/NormalsShipping/DA_VertexAnim_NormalsShipping_Demo_01.gif" alt="Shader Story: Vertex Animation - Normals (Shipping)" title="Shader Story: Vertex Animation - Normals (Shipping)">
</p>

---

### Unity URP Shader Code
A bending mesh with the full decision: a wind deformation that also bends the normal (the cheap "bias" answer), a finite-difference reconstruction, and the blend between them, the one knob that ships most assets.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/VertexAnimation/Shipping/NormalsShipping/NormalsShipping"
{
    Properties
    {
        [MainColor] _Color("Main Color", Color) = (0.6, 0.9, 0.5, 1)

        [Header(Wind)]
        _WindDir("Wind Direction OS", Vector) = (1, 0.2, 0, 0)
        _WindAmplitude("Wind Amplitude", Float) = 0.5
        _WindFrequency("Wind Frequency", Float) = 1.0
        _HeightMask("Height Mask Base", Float) = 0.0

        [Header(Normal Decision)]
        // 0 = keep the imported normal
        // 1 = bend it with the deformation (cheap stylized answer)
        // 2 = reconstruct it from the displaced surface
        [Enum(Keep,0,Bend,1,Reconstruct,2)] _NormalStrategy("Normal Strategy", Float) = 1
        _NormalBlend("Normal Blend", Range(0, 1)) = 0.6
    }

    SubShader
    {
        Tags
        {
            "RenderPipeline" = "UniversalPipeline"
            "RenderType" = "Opaque"
            "Queue" = "Geometry"
        }

        Pass
        {
            Name "UniversalForward"
            Tags { "LightMode" = "UniversalForward" }

            Cull Off
            ZWrite On
            ZTest LEqual

            HLSLPROGRAM
            #pragma target 3.0
            #pragma vertex Vert
            #pragma fragment Frag

            #pragma shader_feature_local _NORMALSTRATEGY_KEEP _NORMALSTRATEGY_BEND _NORMALSTRATEGY_RECONSTRUCT

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            CBUFFER_START(UnityPerMaterial)
                half4 _Color;
                float _NormalStrategy;
                float _NormalBlend;
                float3 _WindDir;
                float _WindAmplitude;
                float _WindFrequency;
                float _HeightMask;
            CBUFFER_END

            struct Attributes
            {
                float3 positionOS : POSITION;
                float3 normalOS : NORMAL;
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float3 normalWS : TEXCOORD0;
                float3 worldPos : TEXCOORD1;
            };

            float WrappedTime()
            {
                const float kWrapPeriod = 1024.0;
                return frac(_Time.y / kWrapPeriod) * kWrapPeriod;
            }

            // The shared wind deformation (positions).
            float3 ApplyWindOffset(float3 positionOS, float3 worldPos, float time)
            {
                float mask = saturate(positionOS.y + _HeightMask);
                float phase = time * _WindFrequency + worldPos.x * 0.5;

                float3 bendDir = normalize(_WindDir);
                return bendDir * (sin(phase) * _WindAmplitude) * mask;
            }

            // The bend answer: tilt the normal in the same direction the
            // surface bends, scaled by the same mask. Cheap, stylized,
            // and stable, with no extra evaluations.
            float3 BendNormalOS(float3 normalOS, float3 positionOS, float time)
            {
                float mask = saturate(positionOS.y + _HeightMask);
                float phase = time * _WindFrequency + TransformObjectToWorld(positionOS).x * 0.5;

                float3 bendDir = normalize(_WindDir);
                float tilt = sin(phase) * _WindAmplitude * 0.5 * mask;

                // Rotate the normal toward the bend direction by the tilt.
                float3 bent = normalOS + bendDir * tilt;
                return normalize(bent);
            }

            // The reconstruct answer: finite differences on the displaced
            // surface: the general method from the Patterns chapter.
            float3 ReconstructNormalOS(float3 positionOS, float time)
            {
                const float eps = 0.02;

                float3 worldPos = TransformObjectToWorld(positionOS);
                float3 p = positionOS + ApplyWindOffset(positionOS, worldPos, time);

                float3 pxOS = positionOS + float3(eps, 0.0, 0.0);
                float3 pzOS = positionOS + float3(0.0, 0.0, eps);

                float3 px = pxOS + ApplyWindOffset(pxOS, TransformObjectToWorld(pxOS), time);
                float3 pz = pzOS + ApplyWindOffset(pzOS, TransformObjectToWorld(pzOS), time);

                return normalize(cross(pz - p, px - p));
            }

            Varyings Vert(Attributes IN)
            {
                Varyings OUT;

                float time = WrappedTime();

                float3 worldPos = TransformObjectToWorld(IN.positionOS);
                float3 displacedOS = IN.positionOS + ApplyWindOffset(IN.positionOS, worldPos, time);
                float3 displacedWS = TransformObjectToWorld(displacedOS);

                float3 originalNormalWS = TransformObjectToWorldNormal(IN.normalOS);

                // The decision ladder, per asset.
                float3 finalNormalOS = IN.normalOS;

                #if defined(_NORMALSTRATEGY_BEND)
                    finalNormalOS = BendNormalOS(IN.normalOS, IN.positionOS, time);
                #elif defined(_NORMALSTRATEGY_RECONSTRUCT)
                    finalNormalOS = ReconstructNormalOS(IN.positionOS, time);
                #endif

                float3 finalNormalWS = TransformObjectToWorldNormal(finalNormalOS);

                // The shipped answer: blend the art-directed normal toward
                // the repaired one. 1.0 = fully trust the reconstruction.
                OUT.normalWS = normalize(lerp(originalNormalWS, finalNormalWS, saturate(_NormalBlend)));

                OUT.positionCS = TransformWorldToHClip(displacedWS);
                OUT.worldPos = displacedWS;
                return OUT;
            }

            half4 Frag(Varyings IN) : SV_Target
            {
                half3 normalWS = normalize(IN.normalWS);
                Light mainLight = GetMainLight(TransformWorldToShadowCoord(IN.worldPos));

                half NdotL = saturate(dot(normalWS, mainLight.direction));

                half3 color = _Color.rgb * (0.25 + NdotL) * mainLight.color;
                color *= mainLight.shadowAttenuation;

                return half4(color, 1.0);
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
// CC BY-NC 4.0. The code is adapted for Godot 4.7 (spatial).

shader_type spatial;
render_mode unshaded, cull_disabled;

uniform vec4 color : source_color = vec4(0.6, 0.9, 0.5, 1.0);

// Wind:
uniform vec3 wind_direction = vec3(1.0, 0.2, 0.0);
uniform float wind_amplitude = 0.5;
uniform float wind_frequency = 1.0;
uniform float height_mask = 0.0;

// Normal strategy:
// 0 = Keep, 1 = Bend, 2 = Reconstruct.
// 0 = keep the imported normal
// 1 = bend it with the deformation (cheap stylized answer)
// 2 = reconstruct it from the displaced surface
uniform int normal_strategy = 1;
uniform float normal_blend = 0.6;

varying vec3 v_normal_ws;
varying vec3 v_world_pos;

// Bounded time for long sessions. TIME is a global built-in.
float wrapped_time() {
    const float k_wrap_period = 1024.0;
    return fract(TIME / k_wrap_period) * k_wrap_period;
}

// The shared wind deformation (positions).
// The world position is a parameter, because MODEL_MATRIX is not visible
// inside a helper function.
vec3 apply_wind_offset(vec3 pos, vec3 world_pos, float time) {
    float mask = clamp(pos.y + height_mask, 0.0, 1.0);
    float phase = time * wind_frequency + world_pos.x * 0.5;

    vec3 bend_dir = normalize(wind_direction);
    return bend_dir * (sin(phase) * wind_amplitude) * mask;
}

// The bend answer: tilt the normal in the same direction the
// surface bends, scaled by the same mask. Cheap, stylized,
// and stable, with no extra evaluations.
vec3 bend_normal_os(vec3 normal, vec3 pos, vec3 world_pos, float time) {
    float mask = clamp(pos.y + height_mask, 0.0, 1.0);
    float phase = time * wind_frequency + world_pos.x * 0.5;

    vec3 bend_dir = normalize(wind_direction);
    float tilt = sin(phase) * wind_amplitude * 0.5 * mask;

    // Rotate the normal toward the bend direction by the tilt.
    vec3 bent = normal + bend_dir * tilt;
    return normalize(bent);
}

// The reconstruct answer: finite differences on the displaced
// surface: the general method from the Patterns chapter.
// The model matrix is a parameter, because MODEL_MATRIX is not visible
// inside a helper function.
vec3 reconstruct_normal_os(vec3 pos, mat4 model_matrix, float time) {
    const float eps = 0.02;

    vec3 p = pos + apply_wind_offset(pos, (model_matrix * vec4(pos, 1.0)).xyz, time);

    vec3 px_os = pos + vec3(eps, 0.0, 0.0);
    vec3 pz_os = pos + vec3(0.0, 0.0, eps);

    vec3 px = px_os + apply_wind_offset(px_os, (model_matrix * vec4(px_os, 1.0)).xyz, time);
    vec3 pz = pz_os + apply_wind_offset(pz_os, (model_matrix * vec4(pz_os, 1.0)).xyz, time);

    return normalize(cross(pz - p, px - p));
}

void vertex() {
    vec3 pos = VERTEX;

    vec3 world_pos = (MODEL_MATRIX * vec4(pos, 1.0)).xyz;
    vec3 displaced = pos + apply_wind_offset(pos, world_pos, wrapped_time());

    vec3 original_normal_ws = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);

    // The decision ladder, per asset.
    vec3 final_normal_os = NORMAL;

    if (normal_strategy == 1) {
        final_normal_os = bend_normal_os(NORMAL, pos, world_pos, wrapped_time());
    } else if (normal_strategy == 2) {
        final_normal_os = reconstruct_normal_os(pos, MODEL_MATRIX, wrapped_time());
    }

    vec3 final_normal_ws = normalize((MODEL_MATRIX * vec4(final_normal_os, 0.0)).xyz);

    // The shipped answer: blend the art-directed normal toward
    // the repaired one. 1.0 = fully trust the reconstruction.
    v_normal_ws = normalize(mix(original_normal_ws, final_normal_ws, clamp(normal_blend, 0.0, 1.0)));

    v_world_pos = (MODEL_MATRIX * vec4(displaced, 1.0)).xyz;

    VERTEX = displaced;
}

void fragment() {
    vec3 normal_ws = normalize(v_normal_ws);
    vec3 light_dir = normalize(vec3(0.35, 0.8, 0.2));
    vec3 light_color = vec3(1.0);

    float ndotl = clamp(dot(normal_ws, light_dir), 0.0, 1.0);

    vec3 col = color.rgb * (0.25 + ndotl) * light_color;

    ALBEDO = col;
    ALPHA = color.a;
}
```

---

## 🔗 Related Chapters

[Normals Reconstruction](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Patterns/NormalsReconstruction.md) • [Pass Consistency](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Shipping/PassConsistency.md) • [Harden Normals](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Derivatives/HardenNormals.md)

**Related functions:** [Cross](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Cross.md) • [Normalize](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Normalize.md) • [Lerp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Lerp.md)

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
