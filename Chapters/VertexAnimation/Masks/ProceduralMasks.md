# Shader Story

## Vertex Animation: Procedural Masks

> A procedural mask answers *where the motion happens and how strongly*, using math, not authored data. The workhorse pairing: a **gradient** gives structure (the base stays planted, the top moves), **noise** breaks the uniformity (not every vertex moves in lockstep), and **smoothstep** turns the result into something an artist can direct.

> **The gradient gives structure, the noise adds variation.** Multiply them, and you get structure *with* variation.

```hlsl
half rawGradient = positionOS.y * _GradientScale + _GradientOffset;  // or uv.y
half gradientMask = smoothstep(_MaskMin, _MaskMax, rawGradient);

half2 noiseUV = positionOS.xz * _NoiseScale;
noiseUV.x += frac(_Time.y * _NoiseSpeed);  // wrapped scroll, never grows
half noiseMask = GradientNoise2D(noiseUV);

half mask = gradientMask * noiseMask;  // structure × breakup
```

---

### Structure × breakup

A gradient alone is structured but uniform; the whole cross-section moves together. Noise alone is varied but unstructured; no readable "planted base". The production pairing multiplies them:

- Gradient: a remap of position (object-space height, or a UV channel) through `smoothstep`, so the falloff is soft and tunable via `_MaskMin` / `_MaskMax`.
- Noise: a cheap 2D gradient noise, scaled and slowly scrolled. It scatters the phase and amplitude so neighbors don't move in perfect agreement.

Two rules that come from the mask being *procedural*:

1. **Masks are not space-neutral.** Noise sampled in object space sticks to the asset; noise sampled in world space stays fixed in the world while the asset moves through the pattern. Same function, different behavior. See [Coordinate Spaces](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/CoordinateSpaces.md).
2. **Debug the mask before you debug the motion.** Render the mask as the final color and *look at it* before applying any displacement. If the mask is wrong, the deformation will be wrong no matter how good the motion function is.

---

### Visual demo
Watch the mask stack up: no mask, the whole surface moves as one; add the gradient and the base stays planted; add noise and the motion breaks apart; combine them for structure with variation. Then move or rotate the asset to feel the object-space versus world-space difference. The debug toggle renders the mask itself as color.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/Masks/ProceduralMasks/DA_VertexAnim_ProceduralMasks_Demo_01.gif" alt="Shader Story: Vertex Animation - Procedural Masks" title="Shader Story: Vertex Animation - Procedural Masks">
</p>

---

### Unity URP Shader Code
One traveling wave plus a mask mode enum, None / Gradient / Noise / GradientNoise, with the noise space switchable between object and world, and a debug output that shows the mask before any displacement is applied.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/VertexAnimation/Masks/ProceduralMasks/ProceduralMasks"
{
    Properties
    {
        [MainColor] _BaseColor("Base Color", Color) = (0.75, 0.85, 1.0, 1.0)

        [Header(Vertex Motion)]
        _Amplitude("Amplitude", Range(0.0, 2.0)) = 0.15
        _WaveFrequency("Wave Frequency", Range(0.0, 20.0)) = 2.0
        _WaveSpeed("Wave Speed", Range(-10.0, 10.0)) = 1.5
        _DisplaceDirectionOS("Displace Direction OS", Vector) = (0, 1, 0, 0)
        _WaveAxisOS("Wave Axis OS", Vector) = (0, 1, 0, 0)

        [Header(Mask Mode)]
        [KeywordEnum(None, Gradient, Noise, GradientNoise)] _MASKMODE("Mask Mode", Float) = 0

        [Header(Gradient)]
        [KeywordEnum(UV_Y, Object_Y)] _GRADIENTSOURCE("Gradient Source", Float) = 0
        _GradientScale("Gradient Scale (Object Y)", Float) = 1.0
        _GradientOffset("Gradient Offset (Object Y)", Float) = 0.0
        _MaskMin("Mask Min", Range(-2.0, 2.0)) = 0.0
        _MaskMax("Mask Max", Range(-2.0, 2.0)) = 1.0

        [Header(Noise)]
        [KeywordEnum(Object, World)] _NOISESPACE("Noise Space", Float) = 0
        _NoiseSeed("Noise Seed", Float) = 42.0
        _NoiseScale("Noise Scale", Range(0.01, 32.0)) = 4.0
        _NoiseSpeed("Noise Scroll Speed", Range(-5.0, 5.0)) = 0.5
        _NoiseContrast("Noise Contrast", Range(0.25, 4.0)) = 1.0

        [Header(Debug)]
        [Toggle(_DEBUG_MASK)] _DebugMask("Debug Mask Output", Float) = 0
    }

    SubShader
    {
        Tags { "RenderPipeline" = "UniversalPipeline" "RenderType" = "Opaque" "Queue" = "Geometry" }

        Pass
        {
            Name "Forward"
            Tags { "LightMode" = "UniversalForward" }

            HLSLPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag

            #pragma shader_feature_local _MASKMODE_NONE _MASKMODE_GRADIENT _MASKMODE_NOISE _MASKMODE_GRADIENTNOISE
            #pragma shader_feature_local _GRADIENTSOURCE_UV_Y _GRADIENTSOURCE_OBJECT_Y
            #pragma shader_feature_local _NOISESPACE_OBJECT _NOISESPACE_WORLD
            #pragma shader_feature_local _DEBUG_MASK

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            struct Attributes
            {
                float4 positionOS : POSITION;
                half3 normalOS : NORMAL;
                half2 uv : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                float3 positionWS : TEXCOORD0;
                half3 normalWS : TEXCOORD1;
                half mask : TEXCOORD2;
            };

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                half _Amplitude;
                half _WaveFrequency;
                half _WaveSpeed;
                half4 _DisplaceDirectionOS;
                half4 _WaveAxisOS;
                half _GradientScale;
                half _GradientOffset;
                half _MaskMin;
                half _MaskMax;
                half _NoiseSeed;
                half _NoiseScale;
                half _NoiseSpeed;
                half _NoiseContrast;
            CBUFFER_END

            // ------------------------------------------------------------
            // Helpers
            // ------------------------------------------------------------

            // Cheap cubic fade for gradient-noise interpolation.
            inline half Fade(half t) { return t * t * (3.0h - 2.0h * t); }

            // Approximate pow, for mask shaping / contrast.
            inline half ApproxPowPositive(half x, half p)
            {
                return exp2(p * log2(max(x, 1e-4h)));
            }

            // Pseudo-random 2D hash for gradient generation.
            inline half2 Hash2(half2 p)
            {
                p += _NoiseSeed;
                p = half2(
                    dot(p, half2(127.1h, 311.7h)),
                    dot(p, half2(269.5h, 183.3h))
                );
                return frac(sin(p) * 43758.5453h) * 2.0h - 1.0h;
            }

            // Simple 2D gradient noise, output ≈ [-1, 1].
            inline half GradientNoise2D(half2 p)
            {
                half2 cell = floor(p);
                half2 f = frac(p);

                half2 g00 = Hash2(cell);
                half2 g10 = Hash2(cell + half2(1.0h, 0.0h));
                half2 g01 = Hash2(cell + half2(0.0h, 1.0h));
                half2 g11 = Hash2(cell + half2(1.0h, 1.0h));

                half n00 = dot(g00, f);
                half n10 = dot(g10, f - half2(1.0h, 0.0h));
                half n01 = dot(g01, f - half2(0.0h, 1.0h));
                half n11 = dot(g11, f - half2(1.0h, 1.0h));

                half2 u = half2(Fade(f.x), Fade(f.y));

                half nx0 = lerp(n00, n10, u.x);
                half nx1 = lerp(n01, n11, u.x);

                return lerp(nx0, nx1, u.y);
            }

            // Wrapped angular time, bounded phase for long sessions.
            inline half GetWrappedWavePhase()
            {
                return frac(_Time.y * _WaveSpeed) * TWO_PI;
            }

            // ------------------------------------------------------------
            // Mask evaluation
            // ------------------------------------------------------------

            inline half EvaluateGradientMask(float3 positionOS, half2 uv)
            {
                half rawGradient;

                #if defined(_GRADIENTSOURCE_UV_Y)
                    rawGradient = uv.y;  // authored UV layout
                #else
                    rawGradient = positionOS.y * _GradientScale + _GradientOffset;
                #endif

                // smoothstep remap: a soft, art-directable falloff.
                return smoothstep(_MaskMin, _MaskMax, rawGradient);
            }

            inline half EvaluateNoiseMask(float3 positionOS, float3 positionWS)
            {
                half2 noiseUV;

                #if defined(_NOISESPACE_OBJECT)
                    noiseUV = (half2)positionOS.xz;  // noise moves with the object
                #else
                    noiseUV = (half2)positionWS.xz;  // noise fixed in the world
                #endif

                noiseUV *= _NoiseScale;
                noiseUV.x += frac(_Time.y * _NoiseSpeed);  // wrapped scroll, never grows

                half n = GradientNoise2D(noiseUV) * 0.5h + 0.5h;
                n = ApproxPowPositive(saturate(n), _NoiseContrast);
                return saturate(n);
            }

            inline half EvaluateMask(float3 positionOS, float3 positionWS, half2 uv)
            {
                #if defined(_MASKMODE_NONE)
                    return 1.0h;
                #elif defined(_MASKMODE_GRADIENT)
                    return EvaluateGradientMask(positionOS, uv);
                #elif defined(_MASKMODE_NOISE)
                    return EvaluateNoiseMask(positionOS, positionWS);
                #else
                    // Structure × breakup.
                    return EvaluateGradientMask(positionOS, uv) * EvaluateNoiseMask(positionOS, positionWS);
                #endif
            }

            // ------------------------------------------------------------
            // Vertex / Fragment
            // ------------------------------------------------------------

            Varyings vert(Attributes IN)
            {
                Varyings OUT;

                float3 positionOS = IN.positionOS.xyz;
                float3 originalPositionWS = TransformObjectToWorld(positionOS);

                // Evaluate the mask before deformation, so it stays stable
                // relative to the source coordinates.
                half mask = EvaluateMask(positionOS, originalPositionWS, IN.uv);

                half3 waveAxisOS = normalize(_WaveAxisOS.xyz);
                half3 displaceDirOS = normalize(_DisplaceDirectionOS.xyz);

                half phaseCoord = dot((half3)positionOS, waveAxisOS);
                half wave = sin(phaseCoord * _WaveFrequency + GetWrappedWavePhase());
                half displacement = wave * _Amplitude * mask;

                positionOS += (float3)(displaceDirOS * displacement);

                OUT.positionWS = TransformObjectToWorld(positionOS);
                OUT.positionHCS = TransformWorldToHClip(OUT.positionWS);
                OUT.normalWS = TransformObjectToWorldNormal(IN.normalOS);
                OUT.mask = mask;
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                // Debug: look at the mask itself before trusting the motion.
                #if defined(_DEBUG_MASK)
                    return half4(IN.mask.xxx, 1.0h);
                #else
                    half3 normalWS = normalize(IN.normalWS);
                    Light mainLight = GetMainLight();

                    half3 lambert = LightingLambert(mainLight.color, mainLight.direction, normalWS);
                    half3 ambient = SampleSH(normalWS);

                    return half4(_BaseColor.rgb * (ambient + lambert), _BaseColor.a);
                #endif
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

uniform vec4 base_color : source_color = vec4(0.75, 0.85, 1.0, 1.0);

// Vertex motion:
uniform float amplitude = 0.15;
uniform float wave_frequency = 2.0;
uniform float wave_speed = 1.5;
uniform vec3 displace_direction = vec3(0.0, 1.0, 0.0);
uniform vec3 wave_axis = vec3(0.0, 1.0, 0.0);

// Mask mode:
// 0 = None, 1 = Gradient, 2 = Noise, 3 = GradientNoise.
uniform int mask_mode = 0;

// Gradient:
// 0 = UV Y, 1 = Object Y.
uniform int gradient_source = 0;
uniform float gradient_scale = 1.0;
uniform float gradient_offset = 0.0;
uniform float mask_min = 0.0;
uniform float mask_max = 1.0;

// Noise:
// 0 = Object, 1 = World.
uniform int noise_space = 0;
uniform float noise_seed = 42.0;
uniform float noise_scale = 4.0;
uniform float noise_speed = 0.5;
uniform float noise_contrast = 1.0;

uniform bool debug_mask = false;

const float TWO_PI = 6.28318530718;

varying float v_mask;

// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------

// Cheap cubic fade for gradient-noise interpolation.
float fade(float t) {
    return t * t * (3.0 - 2.0 * t);
}

// Approximate pow, for mask shaping / contrast.
float approx_pow_positive(float x, float p) {
    return exp2(p * log2(max(x, 1e-4)));
}

// Pseudo-random 2D hash for gradient generation.
vec2 hash2(vec2 p) {
    p += vec2(noise_seed);
    p = vec2(
        dot(p, vec2(127.1, 311.7)),
        dot(p, vec2(269.5, 183.3))
    );
    return fract(sin(p) * 43758.5453) * 2.0 - 1.0;
}

// Simple 2D gradient noise, output approx. [-1, 1].
float gradient_noise_2d(vec2 p) {
    vec2 cell = floor(p);
    vec2 f = fract(p);

    vec2 g00 = hash2(cell);
    vec2 g10 = hash2(cell + vec2(1.0, 0.0));
    vec2 g01 = hash2(cell + vec2(0.0, 1.0));
    vec2 g11 = hash2(cell + vec2(1.0, 1.0));

    float n00 = dot(g00, f);
    float n10 = dot(g10, f - vec2(1.0, 0.0));
    float n01 = dot(g01, f - vec2(0.0, 1.0));
    float n11 = dot(g11, f - vec2(1.0, 1.0));

    vec2 u = vec2(fade(f.x), fade(f.y));

    float nx0 = mix(n00, n10, u.x);
    float nx1 = mix(n01, n11, u.x);

    return mix(nx0, nx1, u.y);
}

// Wrapped angular time, bounded phase for long sessions.
float get_wrapped_wave_phase() {
    return fract(TIME * wave_speed) * TWO_PI;
}

// ------------------------------------------------------------
// Mask evaluation
// ------------------------------------------------------------

float evaluate_gradient_mask(vec3 pos, vec2 uv) {
    float raw_gradient;

    if (gradient_source == 0) {
        raw_gradient = uv.y; // authored UV layout
    } else {
        raw_gradient = pos.y * gradient_scale + gradient_offset;
    }

    // smoothstep remap: a soft, art-directable falloff.
    return smoothstep(mask_min, mask_max, raw_gradient);
}

float evaluate_noise_mask(vec3 pos, vec3 world_pos) {
    vec2 noise_uv;

    if (noise_space == 0) {
        noise_uv = pos.xz; // noise moves with the object
    } else {
        noise_uv = world_pos.xz; // noise fixed in the world
    }

    noise_uv *= noise_scale;
    noise_uv.x += fract(TIME * noise_speed); // wrapped scroll, never grows

    float n = gradient_noise_2d(noise_uv) * 0.5 + 0.5;
    n = approx_pow_positive(clamp(n, 0.0, 1.0), noise_contrast);
    return clamp(n, 0.0, 1.0);
}

float evaluate_mask(vec3 pos, vec3 world_pos, vec2 uv) {
    if (mask_mode == 0) {
        return 1.0;
    } else if (mask_mode == 1) {
        return evaluate_gradient_mask(pos, uv);
    } else if (mask_mode == 2) {
        return evaluate_noise_mask(pos, world_pos);
    }
    // Structure x breakup.
    return evaluate_gradient_mask(pos, uv) * evaluate_noise_mask(pos, world_pos);
}

void vertex() {
    vec3 pos = VERTEX;
    vec3 original_pos_ws = (MODEL_MATRIX * vec4(pos, 1.0)).xyz;

    // Evaluate the mask before deformation, so it stays stable
    // relative to the source coordinates.
    float mask = evaluate_mask(pos, original_pos_ws, UV);
    v_mask = mask;

    vec3 axis = normalize(wave_axis);
    vec3 dir = normalize(displace_direction);

    float phase_coord = dot(pos, axis) * wave_frequency + get_wrapped_wave_phase();
    float wave = sin(phase_coord);
    float displacement = wave * amplitude * mask;

    VERTEX = pos + dir * displacement;
}

void fragment() {
    // Debug: look at the mask itself before trusting the motion.
    if (debug_mask) {
        ALBEDO = vec3(v_mask);
    } else {
        vec3 normal_ws = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
        vec3 light_dir = normalize(vec3(0.35, 0.8, 0.2));
        float lambert = clamp(dot(normal_ws, light_dir), 0.0, 1.0);
        vec3 lit = base_color.rgb * (0.25 + 0.75 * lambert);
        ALBEDO = lit;
    }
    ALPHA = 1.0;
}
```

---

## 🔗 Related Chapters

[Authored Masks](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Masks/AuthoredMasks.md) • [Runtime Masks](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Masks/RuntimeMasks.md) • [Coordinate Spaces](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/CoordinateSpaces.md)

**Related functions:** [Smoothstep](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md) • [Sine / Cosine](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/SineCosine.md) • [Frac](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Frac.md)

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
