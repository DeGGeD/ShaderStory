# Shader Story

## Vertex Animation: Motion Vectors & TAA

> Temporal systems don't only care about the current frame. **TAA, motion blur, and friends need to know where the surface *was* in the previous frame** so history can be reprojected. If the motion-vector pass doesn't evaluate the same deformation, the renderer behaves as if the surface were static, and you get **ghosting, smearing, and shimmering**. Foliage makes this especially visible: thin, alpha-tested, high-frequency, constantly moving.

> Most TAA foliage issues are really **motion-vector consistency** issues. The first instinct, "reduce TAA strength", treats the symptom.

```hlsl
float3 currentOS = EvaluateAnimatedPositionOS(IN.positionOS, IN.color, WrappedTime());
float3 previousOS = EvaluateAnimatedPositionOS(IN.positionOS, IN.color, WrappedTimeOffset(-MotionDeltaTime()));
// motion vector = difference of the two clip-space results
```

---

### What the pass must do

The `MotionVectors` pass evaluates the geometry at **two times**: now, and one delta-time ago, and writes the difference (in screen space) as the motion vector. Three conditions, all mandatory:

1. **The same deformation function** as every other pass (the [Pass Consistency](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Shipping/PassConsistency.md) contract, extended to time).
2. **A deterministic previous-frame result.** If the previous evaluation is driven by unstable randomness or frame-dependent noise, the vectors stay broken even when the code *looks* correct.
3. **The same silhouette behavior.** The same alpha cutout as the forward pass, so TAA doesn't accumulate history through holes that the forward pass clipped.

One legitimate escape valve: for dense distant forests, deliberately simplify or fade motion layers, and *accept* some temporal artifacts as a conscious performance tradeoff, never as an accidental bug (see [LODs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Shipping/Lods.md)).

The previous-frame time must also come from the *same* time source: wrap `time - deltaTime` through the same wrapping function, or the two evaluations live on different clocks.

---

### Visual demo
The current frame looks right, but TAA ghosts and smears the foliage: the motion-vector pass reports zero motion, so history reprojects from the wrong place. The fix toggle makes the motion-vector pass evaluate the same deformation at the current and previous frame, and the ghosts collapse.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/Shipping/MotionVectorsTaa/DA_VertexAnim_MotionVectorsTaa_Demo_01.gif" alt="Shader Story: Vertex Animation - Motion Vectors & TAA" title="Shader Story: Vertex Animation - Motion Vectors & TAA">
</p>

---

### Unity URP Shader Code
A `MotionVectors` pass with both states: broken (zero vectors, on purpose) and fixed (same deformation evaluated at current and previous time).

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/VertexAnimation/Shipping/MotionVectorsTaa/MotionVectorsTaa"
{
    Properties
    {
        [MainColor] _Color("Main Color", Color) = (0.6, 0.9, 0.5, 1)

        [Header(Wind)]
        _WindDir("Wind Direction OS", Vector) = (1, 0.2, 0, 0)
        _WindAmplitude("Wind Amplitude", Float) = 0.4
        _WindFrequency("Wind Frequency", Float) = 1.2
        _HeightMask("Height Mask Base", Float) = 0.0

        [Header(Workshop Fixes)]
        [Toggle(_FIX_MOTION_VECTORS)] _FixMotionVectors("Fix Motion Vectors", Float) = 1
    }

    SubShader
    {
        Tags
        {
            "RenderPipeline" = "UniversalPipeline"
            "RenderType" = "Opaque"
            "Queue" = "Geometry"
        }

        HLSLINCLUDE

        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

        CBUFFER_START(UnityPerMaterial)
            half4 _Color;
            float3 _WindDir;
            float _WindAmplitude;
            float _WindFrequency;
            float _HeightMask;
        CBUFFER_END

        struct Attributes
        {
            float3 positionOS : POSITION;
            float3 normalOS : NORMAL;
            float4 color : COLOR;
        };

        // Bounded time, wrapped once.
        float WrappedTime()
        {
            const float kWrapPeriod = 1024.0;
            return frac(_Time.y / kWrapPeriod) * kWrapPeriod;
        }

        // Previous-frame time through the *same* wrap, so both evaluations
        // live on the same clock.
        float WrappedTimeOffset(float offset)
        {
            const float kWrapPeriod = 1024.0;
            return frac((_Time.y + offset) / kWrapPeriod + 1.0) * kWrapPeriod;
        }

        // Clamp delta time so a hitch can't produce a giant fake vector.
        float MotionDeltaTime()
        {
            return max(unity_DeltaTime.x, 1.0 / 60.0);
        }

        // ------------------------------------------------------------------
        // THE SHARED DEFORMATION, same inputs in every pass.
        // ------------------------------------------------------------------
        float3 ApplyWindOffset(float3 positionOS, float3 worldPos, float time)
        {
            float mask = saturate(positionOS.y + _HeightMask) * saturate(0.5 + _Color.a);
            float phase = time * _WindFrequency + worldPos.x * 0.5;

            float3 bendDir = normalize(_WindDir);
            return bendDir * (sin(phase) * _WindAmplitude) * mask;
        }

        float3 EvaluateAnimatedPositionOS(float3 positionOS, float4 color, float time)
        {
            float3 worldPos = TransformObjectToWorld(positionOS);
            return positionOS + ApplyWindOffset(positionOS, worldPos, time);
        }

        // Motion vector = current NDC minus previous NDC.
        float2 ComputeClipMotionDelta(float3 currentPositionOS, float3 previousPositionOS)
        {
            float4 currentPositionCS = TransformWorldToHClip(TransformObjectToWorld(currentPositionOS));
            float4 previousPositionCS = TransformWorldToHClip(TransformObjectToWorld(previousPositionOS));

            float2 currentPositionNDC = currentPositionCS.xy / max(currentPositionCS.w, 1e-5);
            float2 previousPositionNDC = previousPositionCS.xy / max(previousPositionCS.w, 1e-5);

            return currentPositionNDC - previousPositionNDC;
        }

        ENDHLSL

        // ============================================================
        // FORWARD PASS
        // ============================================================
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

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float3 normalWS : TEXCOORD0;
                float3 worldPos : TEXCOORD1;
            };

            Varyings Vert(Attributes IN)
            {
                Varyings OUT;

                float3 displacedOS = EvaluateAnimatedPositionOS(
                    IN.positionOS, IN.color, WrappedTime());
                float3 displacedWS = TransformObjectToWorld(displacedOS);

                OUT.positionCS = TransformWorldToHClip(displacedWS);
                OUT.normalWS = TransformObjectToWorldNormal(IN.normalOS);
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

        // ============================================================
        // MOTION VECTORS, the structural fix for TAA ghosting.
        // ============================================================
        Pass
        {
            Name "MotionVectors"
            Tags { "LightMode" = "MotionVectors" }

            ZWrite Off
            ZTest LEqual
            Cull Off

            HLSLPROGRAM
            #pragma target 3.0
            #pragma vertex Vert
            #pragma fragment Frag

            #pragma shader_feature_local _FIX_MOTION_VECTORS

            struct MVVaryings
            {
                float4 positionCS : SV_POSITION;
                float2 motionVector : TEXCOORD1;
            };

            MVVaryings Vert(Attributes IN)
            {
                MVVaryings OUT;

                #if defined(_FIX_MOTION_VECTORS)
                    // The fix: the same deformation function, evaluated at the
                    // current and the previous frame, deterministically.
                    float3 currentOS = EvaluateAnimatedPositionOS(
                        IN.positionOS, IN.color, WrappedTime());
                    float3 previousOS = EvaluateAnimatedPositionOS(
                        IN.positionOS, IN.color,
                        WrappedTimeOffset(-MotionDeltaTime()));

                    OUT.motionVector = ComputeClipMotionDelta(currentOS, previousOS);
                #else
                    // The broken case, on purpose: the pass reports zero motion,
                    // so TAA reprojects history from the *rest* position.
                    OUT.motionVector = float2(0.0, 0.0);
                #endif

                OUT.positionCS = TransformObjectToHClip(IN.positionOS);
                return OUT;
            }

            half4 Frag(MVVaryings IN) : SV_Target
            {
                return half4(IN.motionVector, 0.0, 0.0);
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
//
// The Unity version feeds the previous-frame time through a dedicated
// MotionVectors pass. Godot has no per-material motion-vector pass, so the
// port keeps the same two clock evaluations (current and previous) and the
// same structural fix: the deformation function, evaluated at both times,
// decides what a TAA-style compositor would reproject.

shader_type spatial;
render_mode unshaded, cull_disabled;

uniform vec4 color : source_color = vec4(0.6, 0.9, 0.5, 1.0);

// Wind:
uniform vec3 wind_direction = vec3(1.0, 0.2, 0.0);
uniform float wind_amplitude = 0.4;
uniform float wind_frequency = 1.2;
uniform float height_mask = 0.0;

// 0 = off, 1 = on: the structural fix for TAA ghosting.
uniform bool fix_motion_vectors = true;

const float TWO_PI = 6.28318530718;

varying vec3 v_normal_ws;
varying vec3 v_world_pos;
varying vec2 v_motion_vector;

// Bounded time, wrapped once. Godot does not expose the frame delta to the
// shader, so the port uses the same floor Unity applies: 1/60 s.
float wrapped_time() {
    const float k_wrap_period = 1024.0;
    return fract(TIME / k_wrap_period) * k_wrap_period;
}

float wrapped_time_offset(float offset) {
    const float k_wrap_period = 1024.0;
    return fract((TIME + offset) / k_wrap_period + 1.0) * k_wrap_period;
}

float motion_delta_time() {
    return 1.0 / 60.0;
}

// ------------------------------------------------------------------
// THE SHARED DEFORMATION, same inputs in every pass.
// ------------------------------------------------------------------
vec3 apply_wind_offset(vec3 pos, vec3 world_pos, float time) {
    float mask = clamp(pos.y + height_mask, 0.0, 1.0) * clamp(0.5 + color.a, 0.0, 1.0);
    float phase = time * wind_frequency + world_pos.x * 0.5;

    vec3 bend_dir = normalize(wind_direction);
    return bend_dir * (sin(phase) * wind_amplitude) * mask;
}

// The world position is a parameter, because MODEL_MATRIX is not visible
// inside a helper function.
vec3 evaluate_animated_position_os(vec3 pos, vec3 world_pos, float time) {
    return pos + apply_wind_offset(pos, world_pos, time);
}

// Motion vector = current NDC minus previous NDC.
// The object-to-clip matrix is a parameter, because the matrices are not
// visible inside a helper function. MODELVIEW_PROJECTION_MATRIX is the
// direct equivalent of Unity's TransformWorldToHClip.
vec2 compute_clip_motion_delta(vec3 current_pos, vec3 previous_pos, mat4 object_to_clip) {
    vec4 current_clip = object_to_clip * vec4(current_pos, 1.0);
    vec4 previous_clip = object_to_clip * vec4(previous_pos, 1.0);

    vec2 current_ndc = current_clip.xy / max(current_clip.w, 1e-5);
    vec2 previous_ndc = previous_clip.xy / max(previous_clip.w, 1e-5);

    return current_ndc - previous_ndc;
}

void vertex() {
    vec3 world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
    vec3 current_os = evaluate_animated_position_os(VERTEX, world_pos, wrapped_time());
    vec3 previous_os;

    if (fix_motion_vectors) {
        // The fix: the same deformation function, evaluated at the
        // current and the previous frame, deterministically.
        previous_os = evaluate_animated_position_os(VERTEX, world_pos,
            wrapped_time_offset(-motion_delta_time()));
    } else {
        // The broken case, on purpose: zero motion, i.e. the rest
        // position, so a TAA compositor reprojects history from rest.
        previous_os = VERTEX;
    }

    // Object-to-clip chain, the direct equivalent of Unity's
    // TransformWorldToHClip composed with TransformObjectToWorld.
    mat4 object_to_clip = PROJECTION_MATRIX * VIEW_MATRIX * MODEL_MATRIX;
    v_motion_vector = compute_clip_motion_delta(current_os, previous_os, object_to_clip);

    vec3 displaced_ws = (MODEL_MATRIX * vec4(current_os, 1.0)).xyz;
    v_world_pos = displaced_ws;
    v_normal_ws = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);

    VERTEX = current_os;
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

[Pass Consistency](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Shipping/PassConsistency.md) • [LODs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Shipping/Lods.md) • [Normals Reconstruction](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Patterns/NormalsReconstruction.md)

**Related functions:** [Frac](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Frac.md) • [Normalize](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Normalize.md)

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
