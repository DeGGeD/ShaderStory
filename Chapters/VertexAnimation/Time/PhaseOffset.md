# Shader Story

## Vertex Animation: Phase Offset

> If every object uses exactly the same time value, everything moves in perfect sync, and a field of synchronized motion reads as *immediately artificial*. A **phase offset** (a stable value added to the phase) staggers motion per object, per instance, or per vertex. One line of math, and the whole scene stops moving like a machine.

```hlsl
float phase = frac(_Time.y * _Speed + _PhaseOffset) * TWO_PI;
```

---

### Why sync is so visible to the eye

The eye tracks *relative* timing. Two leaves that bend at exactly the same instant are read as "same object, copied"; the brain knows nothing in nature is phase locked. The fix is not more amplitude; it's **controlled irregularity**: the same wave, the same speed, different *starts*.

Where the offset comes from, smallest to largest scope:

- Constant: one `_PhaseOffset` property per material. Breaks sync against other materials, costs nothing.
- Per-vertex: derived from position (e.g. `dot(positionOS, axis) * scale`) or baked into a stream. Spreads the phase *across* the mesh so it forms a traveling wave instead of a rigid pulse.
- Per-instance: a stable hash of the object's world position, or an explicit `[PerRendererData]` value. Breaks sync *between* objects while keeping one shared material.

The offset must be **stable**. A phase re-rolled every frame is not variation; it's shimmer. Derive it from identity (position, a hash, baked data), never from per-frame randomness.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/Time/PhaseOffset/DA_VertexAnim_PhaseOffset_Figure_01.png" alt="Shader Story: Vertex Animation - Phase Offset" title="Shader Story: Vertex Animation - Phase Offset">
</p>

> One property, one shared clock, staggered starts. Enough variation to hide the repetition, not so much that the motion loses its art direction. See [Controlled Irregularity](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Patterns/ControlledIrregularity.md) for the full toolkit.

---

### Visual demo
The same setup from one asset to a field of them. Each object runs the same wave with a different stable phase, so the population sways as *many things* instead of one machine, all from one shared material and one shader.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/Time/PhaseOffset/DA_VertexAnim_PhaseOffset_Demo_01.gif" alt="Shader Story: Vertex Animation - Phase Offset" title="Shader Story: Vertex Animation - Phase Offset">
</p>

---

### Try it live

> A live traveling wave where three phase sources sum into one pulse. The vertex phase scale spreads the pulse across the surface.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/VertexAnimation/Time/PhaseOffset/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/PhaseOffset.js"></script>
-->

---

### Unity URP Shader Code
Three levels of offset in one shader: a constant property, a per-vertex spatial spread, and a stable per-instance hash, so you can see exactly which scope each one affects.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/VertexAnimation/Time/PhaseOffset/PhaseOffset"
{
    Properties
    {
        [MainColor] _BaseColor("Base Color", Color) = (0.55, 0.9, 0.6, 1.0)
        [Min(0.001)] _Speed("Speed", Float) = 1.2
        _Amplitude("Amplitude", Float) = 0.2
        _Frequency("Spatial Frequency", Float) = 3.0
        _MotionAxisOS("Motion Axis (Object Space)", Vector) = (0, 1, 0, 0)

        [Header(Phase offset sources)]
        // Level 1: constant, artist-tuned for the whole material.
        _PhaseOffset("Constant Phase Offset (0..1)", Range(0.0, 1.0)) = 0.0

        // Level 2: per-vertex spread, turns a pulse into a traveling wave.
        _VertexPhaseScale("Vertex Phase Scale", Range(0.0, 10.0)) = 2.0

        // Level 3: per-instance stagger from a stable object hash.
        _InstanceJitter("Instance Phase Jitter", Range(0.0, 1.0)) = 1.0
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

            struct Attributes
            {
                float4 positionOS : POSITION;
                half3 normalOS : NORMAL;
            };

            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                half3 normalWS : TEXCOORD0;
            };

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                half _Speed;
                half _Amplitude;
                half _Frequency;
                half3 _MotionAxisOS;
                half _PhaseOffset;
                half _VertexPhaseScale;
                half _InstanceJitter;
            CBUFFER_END

            // Stable per-object identity: same object, same value, every frame.
            // This is what makes the stagger a *desync* instead of shimmer.
            float Hash13(float3 value)
            {
                value = frac(value * 0.1031);
                value += dot(value, value.yzx + 33.33);
                return frac((value.x + value.y) * value.z);
            }

            Varyings vert(Attributes IN)
            {
                Varyings OUT;

                float3 positionOS = IN.positionOS.xyz;

                // One shared clock, bounded.
                half basePhase = frac(_Time.y * _Speed) * TWO_PI;

                // Level 3: stable per-instance start.
                float3 objectPivotWS = TransformObjectToWorld(float3(0.0, 0.0, 0.0));
                half instancePhase = Hash13(objectPivotWS) * _InstanceJitter * TWO_PI;

                // Level 2: per-vertex spread along the motion axis.
                half vertexPhase = dot((half3)positionOS, _MotionAxisOS) * _VertexPhaseScale;

                // Level 1: constant artist offset.
                half phase = basePhase + instancePhase + vertexPhase + _PhaseOffset * TWO_PI;

                half wave = sin(phase);
                half3 axisOS = normalize(_MotionAxisOS);
                positionOS += axisOS * wave * _Amplitude;

                OUT.positionHCS = TransformObjectToHClip(positionOS);
                OUT.normalWS = TransformObjectToWorldNormal(IN.normalOS);
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                half3 normalWS = normalize(IN.normalWS);
                half ndl = saturate(dot(normalWS, normalize(half3(0.35h, 0.8h, 0.2h))));
                half lit = 0.25h + 0.75h * ndl;
                return half4(_BaseColor.rgb * lit, _BaseColor.a);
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

uniform vec4 base_color : source_color = vec4(0.55, 0.9, 0.6, 1.0);
uniform float speed = 1.2;
uniform float amplitude = 0.2;
uniform float frequency = 3.0;
uniform vec3 motion_axis = vec3(0.0, 1.0, 0.0);

// Phase offset sources:
// Level 1: constant, artist-tuned for the whole material.
uniform float phase_offset = 0.0;

// Level 2: per-vertex spread, turns a pulse into a traveling wave.
uniform float vertex_phase_scale = 2.0;

// Level 3: per-instance stagger from a stable object hash.
uniform float instance_jitter = 1.0;

const float TWO_PI = 6.28318530718;

varying vec3 v_normal_ws;

// Stable per-object identity: same object, same value, every frame.
// This is what makes the stagger a *desync* instead of shimmer.
float hash13(vec3 value) {
    value = fract(value * 0.1031);
    value += dot(value, value.yzx + 33.33);
    return fract((value.x + value.y) * value.z);
}

void vertex() {
    vec3 pos = VERTEX;

    // One shared clock, bounded.
    float base_phase = fract(TIME * speed) * TWO_PI;

    // Level 3: stable per-instance start.
    vec3 object_pivot_ws = (MODEL_MATRIX * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float instance_phase = hash13(object_pivot_ws) * instance_jitter * TWO_PI;

    // Level 2: per-vertex spread along the motion axis.
    float vertex_phase = dot(pos, motion_axis) * vertex_phase_scale;

    // Level 1: constant artist offset.
    float phase = base_phase + instance_phase + vertex_phase + phase_offset * TWO_PI;

    float wave = sin(phase);
    vec3 axis = normalize(motion_axis);
    VERTEX += axis * wave * amplitude;

    v_normal_ws = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

void fragment() {
    vec3 normal_ws = normalize(v_normal_ws);
    float ndl = clamp(dot(normal_ws, normalize(vec3(0.35, 0.8, 0.2))), 0.0, 1.0);
    float lit = 0.25 + 0.75 * ndl;
    ALBEDO = base_color.rgb * lit;
    ALPHA = base_color.a;
}
```

---

## 🔗 Related Chapters

[Time Wrapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Time/TimeWrapping.md) • [Controlled Irregularity](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Patterns/ControlledIrregularity.md) • [Instancing](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Shipping/Instancing.md)

**Related functions:** [Frac](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Frac.md) • [Dot](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Dot.md)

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
