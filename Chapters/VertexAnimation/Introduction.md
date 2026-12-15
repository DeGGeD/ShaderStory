# Shader Story

## Vertex Animation: Introduction

> **Vertex animation** moves mesh vertices in the vertex shader, before rasterization, on the GPU, for every pixel-bound triangle. Used for **cheap, procedural, controllable motion**: foliage in the wind, flags, water ripples, impact reactions, and per-instance variation across thousands of objects sharing one shader.



```hlsl
float3 offsetOS = directionOS * amplitude * mask * sin(time * speed);
positionOS += offsetOS;
```

---

### When the vertex stage is the right tool

The rule that should guide every decision in this chapter:

> **Broad motion, low cost, high control. Not perfect motion.**

The vertex stage is strongest when you need motion that is *cheap, procedural, and controllable*, and it is the wrong tool when the motion has to match a precise simulation, an authored performance, or physical truth. Foliage in the wind: vertex stage. Cloth that must collide: a cloth solver. A flag that must match a recorded animation: bones or a geometry cache.

Keep this as the filter for every idea: *does this need to be believable, or does it need to be true?* Believable: the vertex stage. True: a real system.

One important condition: **the mesh has to be reasonable.** Cheap deformation on a sensible mesh is cheap. The same math on a dense mesh, rendered in four passes, and instanced a thousand times, is suddenly not.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/Introduction/DA_VertexAnim_Introduction_Figure_02.png" alt="Shader Story: Vertex Animation - Introduction" title="Shader Story: Vertex Animation - Introduction">
</p>

---

### What the vertex stage gives you

A well-built vertex stage setup can replace bones, baked clips, and CPU-side updates with one shared shader, drive *many* assets from a single material, and source variation from masks, vertex colors, time offsets, wind, instance data, or gameplay parameters.

The cost model is simple and unforgiving: whatever math you write runs on **every vertex, in every pass, for every instance**. Measure at scene scale, with real density and real passes, never on a single hero asset.

---

### Visual demo
The same mesh, the same material, the only difference is that the vertex stage now adds motion before rasterization. Notice the controls: amplitude, frequency, direction, mask, variation. If you can't tune it, you don't have art direction; you have a trick.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/Introduction/DA_VertexAnim_Introduction_Demo_01.gif" alt="Shader Story: Vertex Animation - Introduction" title="Shader Story: Vertex Animation - Introduction">
</p>

The honest limits of the stage, at a glance:

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/Introduction/DA_VertexAnim_Introduction_Figure_01.png" alt="Shader Story: Vertex Animation - Introduction" title="Shader Story: Vertex Animation - Introduction">
</p>

---

### Unity URP Shader Code
The smallest honest vertex-motion shader: one wrapped phase, one direction, one amplitude, one mask. Everything else in this chapter is a refinement of these four knobs.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/VertexAnimation/Introduction/Introduction"
{
    Properties
    {
        [MainColor] _BaseColor("Base Color", Color) = (0.6, 0.85, 1.0, 1.0)
        [Enum(DirectTime,0,WrappedPhase,1)] _TimeMode("Time Mode", Float) = 1
        [Min(0.001)] _Speed("Speed", Float) = 1.0
        _Amplitude("Amplitude", Float) = 0.25
        _Frequency("Frequency", Float) = 1.0
        _MotionAxisOS("Motion Axis (Object Space)", Vector) = (0, 1, 0, 0)
        _MaskByHeight("Mask By Local Y", Float) = 0.0
        _HeightMin("Height Min", Float) = -0.5
        _HeightMax("Height Max", Float) = 0.5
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
                half _TimeMode;
                half _Speed;
                half _Amplitude;
                half _Frequency;
                half3 _MotionAxisOS;
                half _MaskByHeight;
                half _HeightMin;
                half _HeightMax;
            CBUFFER_END

            // Wrapped 0..1 phase, then back to radians.
            // Bounded time keeps sin() inputs small in long sessions.
            inline half GetAngularTime()
            {
                half timeMode = step(0.5h, _TimeMode);
                half directAngle = _Time.y * _Speed * TWO_PI;
                half wrappedAngle = frac(_Time.y * _Speed) * TWO_PI;
                return lerp(directAngle, wrappedAngle, timeMode);
            }

            // Positional weighting so the mesh does not move as one rigid block.
            inline half GetHeightMask(float3 positionOS)
            {
                half t = saturate((positionOS.y - _HeightMin) / max(0.0001h, _HeightMax - _HeightMin));
                return lerp(1.0h, t * t * (3.0h - 2.0h * t), saturate(_MaskByHeight));
            }

            Varyings vert(Attributes IN)
            {
                Varyings OUT;

                float3 positionOS = IN.positionOS.xyz;

                half3 axisOS = normalize(_MotionAxisOS);
                half heightMask = GetHeightMask(positionOS);
                half angle = GetAngularTime() + positionOS.x * _Frequency;
                half wave = sin(angle);

                positionOS += axisOS * (wave * _Amplitude * heightMask);

                VertexPositionInputs positionInputs = GetVertexPositionInputs(positionOS);
                VertexNormalInputs normalInputs = GetVertexNormalInputs(IN.normalOS);

                OUT.positionHCS = positionInputs.positionCS;
                OUT.normalWS = normalInputs.normalWS;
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

uniform vec4 base_color : source_color = vec4(0.6, 0.85, 1.0, 1.0);
// 0 = DirectTime, 1 = WrappedPhase.
uniform int time_mode = 1;
uniform float speed = 1.0;
uniform float amplitude = 0.25;
uniform float frequency = 1.0;
uniform vec3 motion_axis = vec3(0.0, 1.0, 0.0);
uniform float mask_by_height = 0.0;
uniform float height_min = -0.5;
uniform float height_max = 0.5;

const float TWO_PI = 6.28318530718;

varying vec3 v_normal_ws;

// Wrapped 0..1 phase, then back to radians.
// Bounded time keeps sin() inputs small in long sessions.
// TIME and the uniforms are global, so this helper may read them directly.
float get_angular_time() {
    float wrapped = fract(TIME * speed) * TWO_PI;
    float direct = TIME * speed * TWO_PI;
    return mix(direct, wrapped, step(0.5, float(time_mode)));
}

// Positional weighting so the mesh does not move as one rigid block.
// The position is a parameter, because per-vertex built-ins are not
// visible inside a helper function.
float get_height_mask(float pos_y) {
    float t = clamp((pos_y - height_min) / max(1e-4, height_max - height_min), 0.0, 1.0);
    return mix(1.0, t * t * (3.0 - 2.0 * t), clamp(mask_by_height, 0.0, 1.0));
}

void vertex() {
    vec3 axis = normalize(motion_axis);
    float hm = get_height_mask(VERTEX.y);
    float angle = get_angular_time() + VERTEX.x * frequency;
    float wave = sin(angle);
    VERTEX += axis * (wave * amplitude * hm);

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

[Coordinate Spaces](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/CoordinateSpaces.md) • [Time Wrapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Time/TimeWrapping.md) • [Procedural Masks](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Masks/ProceduralMasks.md) • [Sine Wave Offset](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Patterns/SineWaveOffset.md) • [Pass Consistency](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Shipping/PassConsistency.md)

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
