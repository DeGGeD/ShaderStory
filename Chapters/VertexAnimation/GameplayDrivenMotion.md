# Shader Story

## Vertex Animation: Gameplay-Driven Motion

> Vertex motion stops being a loop and becomes *behavior* when **live game state modulates it**. The build order that makes this legible: **time only → + axis → + mask → + gameplay parameters**. Each addition is a distinct, visible level of believability, and each one reuses the same motion function, so the effect stays composable.

> **Filter gameplay data before it drives deformation.** Smooth and clamp on the CPU; never let raw, jittery inputs reach the vertex math directly.

---

### The four steps

Follow the same shader through the four states; this is the whole subject in thirty seconds.

**Step 1: Time only.** Every vertex receives the same temporal input, so the whole surface pulses uniformly. *This is motion, not yet behavior*, but it's a valuable checkpoint: it proves the deformation path is live before anything else is added.

```hlsl
float phase = GetWrappedTemporalPhase();
float3 move = normalWS * (sin(phase) * _Amplitude);
```

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/GameplayDrivenMotion/DA_VertexAnim_GameplayDrivenMotion_Demo_01.gif" alt="Shader Story: Vertex Animation - Gameplay-Driven Motion" title="Shader Story: Vertex Animation - Gameplay-Driven Motion">
</p>

**Step 2: + Axis.** Project world position onto a direction to spread the phase across the mesh. Now the wave *travels* instead of pulsing. Note the two jobs: the **axis** sets *where the pattern travels*; the **move direction** sets *which way vertices displace*. Different vectors, different effects.

```hlsl
float3 axis = SafeNormalizeAxis(_CharacterForwardWS, float3(0, 0, 1));
float phase = GetWrappedTemporalPhase() + dot(positionWS, axis) * _Frequency;
float3 move = normalWS * (sin(phase) * _Amplitude);
```

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/GameplayDrivenMotion/DA_VertexAnim_GameplayDrivenMotion_Demo_02.gif" alt="Shader Story: Vertex Animation - Gameplay-Driven Motion" title="Shader Story: Vertex Animation - Gameplay-Driven Motion">
</p>

**Step 3: + Mask.** Tell the shader *where motion is allowed*. A vertex-color influence, near zero at the attached end, strong at the free end, does the work: the motion function stays generic and reusable; the *asset* decides where that motion is allowed. Same shader, different meshes, different character.

```hlsl
float3 axis = SafeNormalizeAxis(_CharacterForwardWS, float3(0, 0, 1));
float phase = GetWrappedTemporalPhase() + dot(positionWS, axis) * _Frequency;
float3 move = normalWS * (sin(phase) * _Amplitude * mask);
```

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/GameplayDrivenMotion/DA_VertexAnim_GameplayDrivenMotion_Demo_03.gif" alt="Shader Story: Vertex Animation - Gameplay-Driven Motion" title="Shader Story: Vertex Animation - Gameplay-Driven Motion">
</p>

**Step 4: + Gameplay parameters.** Live data modulates everything: speed scales the response (running streams, standing still leaves a subtle idle flutter), turning adds sideways drag. Two details that matter:

- A *fully static* idle reads as dead; an instant jump from still to full motion reads as fake. Keep a small masked flutter alive at zero speed.
- The inputs are **smoothed** on the CPU (asymmetric response times: fast to engage, slower to settle) so the response feels physical instead of noisy.

```hlsl
float speed = min(_SmoothedSpeed, _VelocityClamp);
float speed01 = saturate(speed / max(_VelocityClamp, 1e-4));
float activation = smoothstep(0.05, 0.5, speed01);
finalMove = lerp(idleMove, animatedMove, activation) + turnTrail;
```

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/GameplayDrivenMotion/DA_VertexAnim_GameplayDrivenMotion_Demo_04.gif" alt="Shader Story: Vertex Animation - Gameplay-Driven Motion" title="Shader Story: Vertex Animation - Gameplay-Driven Motion">
</p>

---

### Unity URP Shader Code
The four states as one enum, with the mask source switchable between vertex color and UV gradient, and the gameplay inputs arriving as smoothed globals from C#.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/VertexAnimation/GameplayDrivenMotion/GameplayDrivenMotion"
{
    Properties
    {
        [Enum(None,0,TimeOnly,1,WorldAxis,2,VertexMask,3,Velocity,4)]
        _DemoState("Demo State", Float) = 0

        [Enum(VertexColor,0,UVGradient,1)]
        _MaskSource("Mask Source", Float) = 0

        _MaskPower("Mask Power", Float) = 1.0
        _MaskInvert("Mask Invert", Float) = 0.0

        _Amplitude("Amplitude", Float) = 0.08
        _Frequency("Frequency", Float) = 3.0
        _Speed("Speed", Float) = 1.5

        // Gameplay inputs: smoothed on the CPU before they get here.
        _IdleAmplitude("Idle Amplitude", Float) = 0.02
        _VelocityStrength("Velocity Strength", Float) = 1.2
        _VelocityClamp("Velocity Clamp", Float) = 2.0
        _AngularStrength("Angular Strength", Float) = 0.8

        _CharacterVelocityWS("Velocity", Vector) = (0, 0, 0, 0)
        _CharacterForwardWS("Forward", Vector) = (0, 0, 1, 0)
        _AngularVelocityWS("Angular Velocity", Vector) = (0, 0, 0, 0)
        _SmoothedSpeed("Smoothed Speed", Float) = 0.0

        [Toggle] _DebugMask("Debug Selected Mask", Float) = 0
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" "Queue" = "Geometry" "RenderPipeline" = "UniversalPipeline" }

        Pass
        {
            Tags { "LightMode" = "UniversalForward" }
            Cull Off

            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            CBUFFER_START(UnityPerMaterial)
                half _DemoState;
                half _MaskSource;
                half _MaskPower;
                half _MaskInvert;

                half _Amplitude;
                half _Frequency;
                half _Speed;
                half _IdleAmplitude;
                half _VelocityStrength;
                half _VelocityClamp;
                half _AngularStrength;

                float3 _CharacterVelocityWS;
                float3 _CharacterForwardWS;
                float3 _AngularVelocityWS;
                half _SmoothedSpeed;

                half _DebugMask;
            CBUFFER_END

            struct Attributes
            {
                float4 positionOS : POSITION;
                float3 normalOS : NORMAL;
                float4 color : COLOR;
                float2 uv : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                half mask : TEXCOORD1;
            };

            // Bounded temporal phase: keep sin() inputs small in long sessions.
            float GetWrappedTemporalPhase()
            {
                float phase = _Time.y * _Speed * _Frequency;
                return frac(phase / TWO_PI) * TWO_PI;
            }

            float3 SafeNormalizeAxis(float3 v, float3 fallback)
            {
                float lenSq = dot(v, v);
                return (lenSq > 1e-6) ? normalize(v) : fallback;
            }

            // Step 3: the asset decides where motion is allowed.
            half GetMask(Attributes IN)
            {
                half mask = 1.0h;

                if (_DemoState >= 3.0h)
                {
                    if (_MaskSource < 0.5)
                    {
                        mask = IN.color.r;  // painted influence
                    }
                    else
                    {
                        half t = IN.uv.y;  // UV gradient, remapped
                        mask = saturate(t);
                    }

                    if (_MaskInvert > 0.5h)
                        mask = 1.0h - mask;

                    mask = pow(mask, _MaskPower);
                }

                return mask;
            }

            Varyings vert(Attributes IN)
            {
                Varyings OUT;

                float3 positionWS = TransformObjectToWorld(IN.positionOS.xyz);
                float3 normalWS = TransformObjectToWorldNormal(IN.normalOS);

                half mask = GetMask(IN);
                float3 finalMove = 0;

                // =====================================================
                // Steps 1-3: the loop, gaining one ingredient at a time
                // =====================================================
                if (_DemoState < 4.0h)
                {
                    if (_DemoState > 0.0h)
                    {
                        float phase = GetWrappedTemporalPhase();

                        // Step 2: position projects onto the axis -> the wave travels.
                        if (_DemoState >= 2.0h)
                        {
                            float3 axis = SafeNormalizeAxis(_CharacterForwardWS, float3(0, 0, 1));
                            phase += dot(positionWS, axis) * _Frequency;
                        }

                        float wave = sin(phase);

                        // Steps 2-3 displace along the surface normal;
                        // step 3 scales it by the mask so the base stays planted.
                        finalMove = normalWS * (wave * _Amplitude * mask);
                    }
                }

                // =====================================================
                // Step 4: live gameplay data modulates the loop
                // =====================================================
                else
                {
                    float3 vel = _CharacterVelocityWS;

                    // Filtered speed: clamped, then shaped into a smooth activation.
                    float speed = min(_SmoothedSpeed, _VelocityClamp);
                    float speed01 = saturate(speed / max(_VelocityClamp, 1e-4));
                    float activation = smoothstep(0.05, 0.5, speed01);

                    float3 forwardAxis = SafeNormalizeAxis(_CharacterForwardWS, float3(0, 0, 1));
                    float3 velocityAxis = SafeNormalizeAxis(vel, forwardAxis);
                    float3 sideAxis = SafeNormalizeAxis(cross(float3(0, 1, 0), forwardAxis), float3(1, 0, 0));

                    // Small masked flutter at rest: a fully static idle reads as dead.
                    float idlePhase = _Time.y * _Speed * 0.5h
                                     + dot(positionWS, forwardAxis) * _Frequency * 0.5;
                    float idleWave = sin(idlePhase) * cos(idlePhase * 0.7 + positionWS.y * 0.45);

                    float3 tipBias = float3(mask * mask * mask);

                    // Idle: subtle side sway. Moving: the wave streams with travel.
                    float3 idleMove = sideAxis * (idleWave * _IdleAmplitude * tipBias.x);

                    float travelAxis = SafeNormalizeAxis(lerp(forwardAxis, velocityAxis, activation), forwardAxis);
                    float temporalPhase = GetWrappedTemporalPhase();
                    float spatialPhase = dot(positionWS, travelAxis) * _Frequency;
                    float wave = sin(temporalPhase + spatialPhase);

                    float motionBoost = lerp(0.25, 1.0, speed01) * _VelocityStrength;
                    float3 animatedMove = normalWS * (wave * _Amplitude * mask * motionBoost);

                    // Signed turn rate: turning drags the free edge sideways.
                    float turnRate = dot(_AngularVelocityWS, float3(0, 1, 0));
                    float turnAmount = saturate(abs(turnRate) * _AngularStrength);
                    float3 turnTrail = (-sign(turnRate) * sideAxis) * (0.08h * turnAmount * tipBias.x);

                    finalMove = lerp(idleMove, animatedMove, activation) + turnTrail;
                }

                positionWS += (float3)finalMove;

                OUT.positionHCS = TransformWorldToHClip(positionWS);
                OUT.mask = mask;
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                if (_DebugMask > 0.5h)
                    return half4(IN.mask.xxx, 1.0);  // look at the mask first

                return half4(1.0, 0.85, 0.2, 1.0);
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

// 0 = None, 1 = TimeOnly, 2 = WorldAxis, 3 = VertexMask, 4 = Velocity.
uniform int demo_state = 0;
// 0 = VertexColor, 1 = UVGradient.
uniform int mask_source = 0;
uniform float mask_power = 1.0;
uniform float mask_invert = 0.0;

uniform float amplitude = 0.08;
uniform float frequency = 3.0;
uniform float speed = 1.5;

// Gameplay inputs: smoothed on the CPU before they get here.
uniform float idle_amplitude = 0.02;
uniform float velocity_strength = 1.2;
uniform float velocity_clamp = 2.0;
uniform float angular_strength = 0.8;

uniform vec3 character_velocity_ws = vec3(0.0);
uniform vec3 character_forward_ws = vec3(0.0, 0.0, 1.0);
uniform vec3 angular_velocity_ws = vec3(0.0);
uniform float smoothed_speed = 0.0;

uniform bool debug_mask = false;

const float TWO_PI = 6.28318530718;

varying float v_mask;

// Bounded temporal phase: keep sin() inputs small in long sessions.
// TIME and the uniforms are global, so this helper may read them directly.
float get_wrapped_temporal_phase() {
    float phase = TIME * speed * frequency;
    return fract(phase / TWO_PI) * TWO_PI;
}

// Safe normalize: a direction may arrive as zero, so fall back to a default.
// The vector is a parameter, so no built-in access is needed here.
vec3 safe_normalize(vec3 v, vec3 fallback) {
    float len_sq = dot(v, v);
    return len_sq > 1e-6 ? v * (1.0 / sqrt(len_sq)) : fallback;
}

// Step 3: the asset decides where motion is allowed.
// The painted color and the UV are passed in, because per-vertex built-ins
// are not visible inside a helper function.
float get_mask(float color_r, float uv_y) {
    float mask = 1.0;

    if (demo_state >= 3) {
        if (mask_source == 0) {
            mask = color_r; // painted influence
        } else {
            mask = clamp(uv_y, 0.0, 1.0); // UV gradient, remapped
        }

        if (mask_invert > 0.5) {
            mask = 1.0 - mask;
        }

        mask = pow(mask, mask_power);
    }

    return mask;
}

void vertex() {
    vec3 normal_ws = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
    vec3 pos_ws = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;

    float mask = get_mask(COLOR.r, UV.y);
    v_mask = mask;
    vec3 final_move = vec3(0.0);

    // =================================================
    // Steps 1-3: the loop, gaining one ingredient at a time
    // =================================================
    if (demo_state < 4) {
        if (demo_state > 0) {
            float phase = get_wrapped_temporal_phase();

            // Step 2: position projects onto the axis -> the wave travels.
            if (demo_state >= 2) {
                vec3 axis = safe_normalize(character_forward_ws, vec3(0.0, 0.0, 1.0));
                phase += dot(pos_ws, axis) * frequency;
            }

            float wave = sin(phase);

            // Steps 2-3 displace along the surface normal;
            // step 3 scales it by the mask so the base stays planted.
            final_move = normal_ws * (wave * amplitude * mask);
        }
    }
    // =================================================
    // Step 4: live gameplay data modulates the loop
    // =================================================
    else {
        vec3 vel = character_velocity_ws;

        // Filtered speed: clamped, then shaped into a smooth activation.
        float move_speed = min(smoothed_speed, velocity_clamp);
        float speed01 = clamp(move_speed / max(velocity_clamp, 1e-4), 0.0, 1.0);
        float activation = smoothstep(0.05, 0.5, speed01);

        vec3 forward_axis = safe_normalize(character_forward_ws, vec3(0.0, 0.0, 1.0));
        vec3 velocity_axis = safe_normalize(vel, forward_axis);
        vec3 side_axis = safe_normalize(cross(vec3(0.0, 1.0, 0.0), forward_axis), vec3(1.0, 0.0, 0.0));

        // Small masked flutter at rest: a fully static idle reads as dead.
        float idle_phase = TIME * speed * 0.5
                          + dot(pos_ws, forward_axis) * frequency * 0.5;
        float idle_wave = sin(idle_phase) * cos(idle_phase * 0.7 + pos_ws.y * 0.45);

        vec3 tip_bias = vec3(mask * mask * mask);

        // Idle: subtle side sway. Moving: the wave streams with travel.
        vec3 idle_move = side_axis * (idle_wave * idle_amplitude * tip_bias.x);

        vec3 travel_axis = safe_normalize(mix(forward_axis, velocity_axis, activation), forward_axis);
        float temporal_phase = get_wrapped_temporal_phase();
        float spatial_phase = dot(pos_ws, travel_axis) * frequency;
        float wave = sin(temporal_phase + spatial_phase);

        float motion_boost = mix(0.25, 1.0, speed01) * velocity_strength;
        vec3 animated_move = normal_ws * (wave * amplitude * mask * motion_boost);

        // Signed turn rate: turning drags the free edge sideways.
        float turn_rate = dot(angular_velocity_ws, vec3(0.0, 1.0, 0.0));
        float turn_amount = clamp(abs(turn_rate) * angular_strength, 0.0, 1.0);
        vec3 turn_trail = (-sign(turn_rate) * side_axis) * (0.08 * turn_amount * tip_bias.x);

        final_move = mix(idle_move, animated_move, activation) + turn_trail;
    }

    // World-space displacement, transformed back into object space.
    VERTEX += (inverse(MODEL_MATRIX) * vec4(final_move, 0.0)).xyz;
}

void fragment() {
    if (debug_mask) {
        ALBEDO = vec3(v_mask); // look at the mask first
    } else {
        ALBEDO = vec3(1.0, 0.85, 0.2);
    }
    ALPHA = 1.0;
}
```

And the smoothing that makes step 4 feel physical, asymmetric response times on the CPU:

```csharp
// Fast to engage, slower to settle: the classic physical-feel trick.
float responseTime = moving ? 0.08f : 0.25f;
float lerpFactor = 1f - Mathf.Exp(-Time.deltaTime / responseTime);
velocityWS = Vector3.Lerp(velocityWS, rawVelocity, lerpFactor);

targetRenderer.material.SetFloat("_SmoothedSpeed", velocityWS.magnitude);
targetRenderer.material.SetVector("_CharacterVelocityWS", velocityWS);
targetRenderer.material.SetVector("_CharacterForwardWS", transform.forward);
targetRenderer.material.SetVector("_AngularVelocityWS", Vector3.up * smoothedYawRate);
```

---

## 🔗 Related Chapters

[Procedural Masks](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Masks/ProceduralMasks.md) • [Authored Masks](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Masks/AuthoredMasks.md) • [Sine Wave Offset](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Patterns/SineWaveOffset.md) • [Phase Offset](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Time/PhaseOffset.md)

**Related functions:** [Dot](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Dot.md) • [Smoothstep](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md) • [Clamp / Saturate](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/ClampSaturate.md)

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
