# Shader Story

## Vertex Animation: Easing Functions

> Once you have a normalized 0..1 time value, **easing reshapes how it moves**. Linear time changes at a constant rate, which reads as mechanical. An easing curve changes the *acceleration profile*: ease-in reads as anticipation, ease-out as recovery, bounce and elastic as impact and recoil. The start and end can be identical; the curve between them is what the eye actually reads.

> **Ping-pong** converts a hard 0→1 loop into a continuous 0→1→0, the natural fit for breathing, sway, and anything that should ease back instead of snapping.



```hlsl
half t = frac(_Time.y / _Duration);  // local 0..1 loop
half tpp = 1.0 - abs(2.0 * t - 1.0);  // ping-pong: 0 -> 1 -> 0
half eased = EaseInOutSine(tpp);  // shape the acceleration
```

---

### Shaping the curve

The family, and what each one *feels* like:

- Linear: constant rate. Reads as a machine.
- In Sine / In Quad / In Cubic: start slow, accelerate. Reads as *anticipation, charge-up*.
- Out Sine / Out Quad / Out Cubic: start fast, settle. Reads as *recovery, landing*.
- In-Out Sine / In-Out Quad / In-Out Cubic: soft, controlled. Often the best default for organic motion.
- Out Bounce: hits the target, drops, settles. Stylized landing.
- In-Out Back / Out Elastic: overshoot and secondary response. Great for stylized impacts and recoil; easy to overuse.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/Time/EasingFunctions/DA_VertexAnim_EasingFunctions_Figure_01.png" alt="Shader Story: Vertex Animation - Easing Functions" title="Shader Story: Vertex Animation - Easing Functions">
</p>

### Two structural details

**Ping-pong removes the hard restart.** A wrapped phase runs 0 to 1, then snaps back to 0. One expression turns that sawtooth into a triangle wave:

```hlsl
half tpp = 1.0 - abs(2.0 * t - 1.0);
```

That single line turns a jarring loop into a continuous in-out motion, the difference between "resetting" and "breathing".

**Centralize the helpers.** If the effect will live in a project long enough for someone else to maintain it, put the easing and ping-pong helpers in a shared include file, not copied into every shader. One definition, every pass, no drift.

---

### Visual demo
One object, one distance, seven curves. Flip through the modes: identical endpoints, identical amplitude, but each curve reads as a different physical event. Toggle ping-pong to watch the loop stop snapping. The raw-phase bypass lets you compare shaped time against the unshaped clock.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/Time/EasingFunctions/DA_VertexAnim_EasingFunctions_Demo_01.gif" alt="Shader Story: Vertex Animation - Easing Functions" title="Shader Story: Vertex Animation - Easing Functions">
</p>

---

### Unity URP Shader Code
A short, readable demo enum: the full easing library lives in the shared include, exactly as it should in a real project.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/VertexAnimation/Time/EasingFunctions/EasingFunctions"
{
    Properties
    {
        [MainColor] _BaseColor("Base Color", Color) = (1.0, 0.9, 0.7, 1.0)

        // Keep the live demo enum short and readable.
        // The actual easing math is centralized in the shared include.
        [Enum(Linear,0,InSine,1,InOutSine,2,InQuad,3,OutBounce,4,InOutBack,5,OutElastic,6)]
        _EaseMode("Easing Function", Float) = 0

        [Min(0.001)] _Duration("Duration (Seconds)", Float) = 1.5
        _Distance("Distance", Float) = 0.75
        _MoveDirectionOS("Move Direction (Object Space)", Vector) = (0, 1, 0, 0)

        // 0 = one-way looping motion 0->1, 1 = ping-pong motion 0->1->0
        [Toggle] _PingPong("Ping Pong", Float) = 0

        // Lets you compare shaped time vs raw linear time.
        [Toggle] _UseRawPhase("Use Raw Phase (Bypass Ease)", Float) = 0

        // Presentation: move 0->Distance, or -Distance->+Distance around rest pose.
        [Toggle] _CenterAroundOrigin("Center Around Rest Pose", Float) = 0
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" "Queue" = "Geometry" "RenderPipeline" = "UniversalPipeline" }

        Pass
        {
            Name "Forward"
            Tags { "LightMode" = "UniversalForward" }

            HLSLPROGRAM
            #pragma target 4.5
            #pragma vertex vert
            #pragma fragment frag

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            // -----------------------------------------------------------------
            // Reusable easing library.
            // Input: t in [0..1]. Output: usually [0..1] (back/elastic overshoot).
            // Centralize these, one definition, every shader, every pass.
            // -----------------------------------------------------------------

            inline half EaseLinear(half t) { return t; }
            inline half EaseInSine(half t) { return 1.0h - cos(0.5h * PI * t); }
            inline half EaseInOutSine(half t) { return 0.5h - 0.5h * cos(PI * t); }
            inline half EaseInQuad(half t) { return t * t; }

            inline half EaseOutBounce(half t)
            {
                const half n1 = 7.5625h;
                const half d1 = 2.75h;

                if (t < 1.0h / d1)
                    return n1 * t * t;
                else if (t < 2.0h / d1)
                {
                    t -= 1.5h / d1;
                    return n1 * t * t + 0.75h;
                }
                else if (t < 2.5h / d1)
                {
                    t -= 2.25h / d1;
                    return n1 * t * t + 0.9375h;
                }
                else
                {
                    t -= 2.625h / d1;
                    return n1 * t * t + 0.984375h;
                }
            }

            inline half EaseInOutBack(half t)
            {
                const half c1 = 1.70158h;
                const half c2 = c1 * 1.525h;

                if (t < 0.5h)
                {
                    half x = 2.0h * t;
                    return 0.5h * (x * x * ((c2 + 1.0h) * x - c2));
                }
                else
                {
                    half x = 2.0h * t - 2.0h;
                    return 0.5h * (x * x * ((c2 + 1.0h) * x + c2) + 2.0h);
                }
            }

            inline half EaseOutElastic(half t)
            {
                const half c4 = (2.0h * PI) / 3.0h;

                if (t == 0.0h) return 0.0h;
                if (t == 1.0h) return 1.0h;

                return pow(2.0h, -10.0h * t) * sin((t * 10.0h - 0.75h) * c4) + 1.0h;
            }

            inline half ApplyEaseByEnum(half t, int easeMode)
            {
                switch (easeMode)
                {
                    case 0: return EaseLinear(t);
                    case 1: return EaseInSine(t);
                    case 2: return EaseInOutSine(t);
                    case 3: return EaseInQuad(t);
                    case 4: return EaseOutBounce(t);
                    case 5: return EaseInOutBack(t);
                    case 6: return EaseOutElastic(t);
                    default: return t;
                }
            }

            struct Attributes
            {
                float4 positionOS : POSITION;
                half3 normalOS : NORMAL;
            };

            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                half3 normalWS : TEXCOORD0;
                half debugPhase : TEXCOORD1;
            };

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                half3 _MoveDirectionOS;
                half _Distance;
                half _Duration;
                half _EaseMode;
                half _PingPong;
                half _UseRawPhase;
                half _CenterAroundOrigin;
            CBUFFER_END

            inline half GetLoopPhase01()
            {
                half invDuration = rcp(max(_Duration, 0.0001h));
                return frac(_Time.y * invDuration);
            }

            // 0..1 sawtooth -> 0..1..0 triangle wave.
            inline half ToPingPong01(half t)
            {
                return 1.0h - abs(2.0h * t - 1.0h);
            }

            inline half3 SafeNormalizeHalf3(half3 v)
            {
                half lenSq = dot(v, v);
                return (lenSq > 1e-6h) ? v * rsqrt(lenSq) : half3(0.0h, 1.0h, 0.0h);
            }

            Varyings vert(Attributes IN)
            {
                Varyings OUT;

                float3 positionOS = IN.positionOS.xyz;

                // Whole-object translation: every vertex receives the same time value.
                half baseT = GetLoopPhase01();
                half loopT = lerp(baseT, ToPingPong01(baseT), saturate(_PingPong));

                int easeMode = (int)round(_EaseMode);
                half easedT = ApplyEaseByEnum(loopT, easeMode);
                half finalT = lerp(easedT, loopT, saturate(_UseRawPhase));

                half3 moveDirOS = SafeNormalizeHalf3(_MoveDirectionOS);

                // One-way: 0 -> Distance. Centered: -Distance -> +Distance.
                half displacementT = lerp(finalT, finalT * 2.0h - 1.0h, saturate(_CenterAroundOrigin));
                positionOS += moveDirOS * (displacementT * _Distance);

                VertexPositionInputs positionInputs = GetVertexPositionInputs(positionOS);
                VertexNormalInputs normalInputs = GetVertexNormalInputs(IN.normalOS);

                OUT.positionHCS = positionInputs.positionCS;
                OUT.normalWS = normalInputs.normalWS;
                OUT.debugPhase = finalT;
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                half3 normalWS = normalize(IN.normalWS);
                half ndl = saturate(dot(normalWS, normalize(half3(-0.3h, 0.85h, 0.25h))));
                half lighting = 0.2h + 0.8h * ndl;

                // Light feedback so the eased state is visible on the surface.
                half accent = lerp(0.92h, 1.08h, IN.debugPhase);

                return half4(_BaseColor.rgb * lighting * accent, _BaseColor.a);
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
render_mode unshaded;

uniform vec4 base_color : source_color = vec4(1.0, 0.9, 0.7, 1.0);

// 0 = Linear, 1 = InSine, 2 = InOutSine, 3 = InQuad,
// 4 = OutBounce, 5 = InOutBack, 6 = OutElastic.
uniform int ease_mode = 0;
uniform float duration = 1.5;
uniform float distance = 0.75;
uniform vec3 move_direction = vec3(0.0, 1.0, 0.0);

// 0 = one-way looping motion 0->1, 1 = ping-pong motion 0->1->0.
uniform bool ping_pong = false;

// Lets you compare shaped time vs raw linear time.
uniform bool use_raw_phase = false;

// Presentation: move 0->Distance, or -Distance->+Distance around rest pose.
uniform bool center_around_origin = false;

varying vec3 v_normal_ws;
varying float v_debug_phase;

// -----------------------------------------------------------------
// Reusable easing library.
// Input: t in [0..1]. Output: usually [0..1] (back/elastic overshoot).
// Centralize these, one definition, every shader, every pass.
// -----------------------------------------------------------------

float ease_linear(float t) { return t; }
float ease_in_sine(float t) { return 1.0 - cos(0.5 * PI * t); }
float ease_in_out_sine(float t) { return 0.5 - 0.5 * cos(PI * t); }
float ease_in_quad(float t) { return t * t; }

float ease_out_bounce(float t) {
    const float n1 = 7.5625;
    const float d1 = 2.75;

    if (t < 1.0 / d1) {
        return n1 * t * t;
    } else if (t < 2.0 / d1) {
        t -= 1.5 / d1;
        return n1 * t * t + 0.75;
    } else if (t < 2.5 / d1) {
        t -= 2.25 / d1;
        return n1 * t * t + 0.9375;
    } else {
        t -= 2.625 / d1;
        return n1 * t * t + 0.984375;
    }
}

float ease_in_out_back(float t) {
    const float c1 = 1.70158;
    const float c2 = c1 * 1.525;

    if (t < 0.5) {
        float x = 2.0 * t;
        return 0.5 * (x * x * ((c2 + 1.0) * x - c2));
    } else {
        float x = 2.0 * t - 2.0;
        return 0.5 * (x * x * ((c2 + 1.0) * x + c2) + 2.0);
    }
}

float ease_out_elastic(float t) {
    const float c4 = (2.0 * PI) / 3.0;

    if (t == 0.0) return 0.0;
    if (t == 1.0) return 1.0;

    return pow(2.0, -10.0 * t) * sin((t * 10.0 - 0.75) * c4) + 1.0;
}

float apply_ease_by_enum(float t, int mode) {
    if (mode == 0) return ease_linear(t);
    if (mode == 1) return ease_in_sine(t);
    if (mode == 2) return ease_in_out_sine(t);
    if (mode == 3) return ease_in_quad(t);
    if (mode == 4) return ease_out_bounce(t);
    if (mode == 5) return ease_in_out_back(t);
    if (mode == 6) return ease_out_elastic(t);
    return t;
}

float get_loop_phase01() {
    float inv_duration = 1.0 / max(duration, 1e-4);
    return fract(TIME * inv_duration);
}

// 0..1 sawtooth -> 0..1..0 triangle wave.
float to_ping_pong01(float t) {
    return 1.0 - abs(2.0 * t - 1.0);
}

vec3 safe_normalize(vec3 v) {
    float len_sq = dot(v, v);
    return len_sq > 1e-6 ? v * (1.0 / sqrt(len_sq)) : vec3(0.0, 1.0, 0.0);
}

void vertex() {
    // Whole-object translation: every vertex receives the same time value.
    float base_t = get_loop_phase01();
    float loop_t = mix(base_t, to_ping_pong01(base_t), float(ping_pong));

    float eased_t = apply_ease_by_enum(loop_t, ease_mode);
    float final_t = mix(eased_t, loop_t, float(use_raw_phase));

    vec3 move_dir = safe_normalize(move_direction);

    // One-way: 0 -> Distance. Centered: -Distance -> +Distance.
    float displacement_t = mix(final_t, final_t * 2.0 - 1.0, float(center_around_origin));
    VERTEX += move_dir * (displacement_t * distance);

    v_normal_ws = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
    v_debug_phase = final_t;
}

void fragment() {
    vec3 normal_ws = normalize(v_normal_ws);
    float ndl = clamp(dot(normal_ws, normalize(vec3(-0.3, 0.85, 0.25))), 0.0, 1.0);
    float lighting = 0.2 + 0.8 * ndl;

    // Light feedback so the eased state is visible on the surface.
    float accent = mix(0.92, 1.08, v_debug_phase);

    ALBEDO = base_color.rgb * lighting * accent;
    ALPHA = base_color.a;
}
```

---

## 🔗 Related Chapters

[Time Wrapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Time/TimeWrapping.md) • [Phase Offset](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Time/PhaseOffset.md) • [Sine Wave Offset](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Patterns/SineWaveOffset.md)

**Related functions:** [Smoothstep](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md) • [Sine / Cosine](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/SineCosine.md) • [Power](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Power.md)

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
