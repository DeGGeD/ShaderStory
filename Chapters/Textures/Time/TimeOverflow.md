# Shader Story

## Textures: Time Overflow

> Every frame `_Time.y` grows a little, and it never shrinks. For an effect that runs for seconds that is fine. For motion that runs for hours, the number eventually grows past what a float can still count in, and the motion that was smooth starts to waver. **Time overflow** is that failure, and its prevention is a single habit: wrap time into a bounded phase before it touches any motion.

```hlsl
half phase = frac(_Time.y * _Speed);   // 0..1, forever
```

---

### A precision that erodes

A float carries about seven significant digits, and the gap between two neighboring representable values doubles every time the number doubles. Near 1 second, those gaps are far smaller than a frame. An hour of continuous running puts `_Time.y` near 3600, and the gap between floats there is a quarter of a millisecond, still smaller than a 16.7 ms frame, so nothing is wrong yet. But the gap keeps growing while the frame stays the same size. Somewhere around a full day of running, one frame of time shrinks below one float step, and from then on each frame either leaves the value exactly where it was or moves it by a whole step. The wave stutters first, then freezes.

In a texture the same math reads even earlier, because the error lands in texels. A scrolling UV built on raw time drifts by fractions of a pixel, and the pattern shimmers where it should flow, which is the tell you will actually see in a long session. The cruel part is that the failure is slow. You test for two minutes, everything is smooth, you ship it, and an always-on scene brings the waver back later. On mobile, where half precision is in play with ten mantissa bits instead of twenty-three, the same motion can start wavering within minutes.

The trap is the diagnosis. When a wave stutters in a long session, the instinct is to blame the driver, the GPU, the frame rate. The motion is usually just running out of room inside its own number.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Time/TimeOverflow/DA_Textures_Time_TimeOverflow_Figure_01.png" alt="Shader Story: Textures - Time Overflow" title="Shader Story: Textures - Time Overflow">
</p>

### Wrap, don't patch

The fix is to make the argument small, not to repair the big number. Motion that repeats has a period, and anything that repeats can be described by a phase between 0 and 1:

```hlsl
// Periodic motion: a bounded phase, one cycle per 1/_Speed seconds.
half phase = frac(_Time.y * _Speed);

// Duration-based motion: local time inside one cycle.
float local = fmod(_Time.y, _Duration) / _Duration;
```

The shape of the motion does not change. The `frac` removes whole cycles, and the wave does not care about whole cycles, because a sine with one extra full turn is the same sine. Only the size of the input changes, and that is exactly what the precision needs. The [Time Wrapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Time/TimeWrapping.md) chapter states the same rule for the vertex animation library, and it holds here: continuous time for systems, wrapped time for motion. A one shot event, a five second cutscene, a quest counter, can stay on raw time, because it never runs long enough to overflow. Anything that loops, a scroll, a pulse, a breathing blend, wraps first.

One place the habit breaks is the order of operations. `frac(_Time.y) * _Speed` looks almost the same as `frac(_Time.y * _Speed)`, but it wraps before scaling, so the value pops back to zero at every whole second of time whenever the speed is not a whole number. Wrap the quantity that has the period.

---

### What the shader does

The shader draws two waves from the same motion, one from raw time and one from a wrapped phase, with a session offset that simulates hours of running. As the offset climbs, the raw wave starts to stutter and freeze while the wrapped wave keeps moving smoothly.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Time/TimeOverflow/DA_Textures_Time_TimeOverflow_Schematic_01.svg" alt="Shader Story: Textures: Time Overflow - schematic" title="Shader Story: Textures: Time Overflow - schematic">
</p>
<p align="center"><em>Illustrative schematic: Raw time stutters and freezes; wrapped phase keeps moving.</em></p>

---

### Try it live

> The overflow experiment runs live here. Push the simulated session slider toward the right edge and watch the raw time line stutter while the wrapped line keeps its shape.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/Textures/Time/TimeOverflow/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/TimeOverflow.js"></script>
-->

---

### Unity URP Shader Code

Two scanline waves, one session slider, and the precision difference made visible.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/Textures/Time/TimeOverflow/TimeOverflow"
{
    Properties
    {
        [MainColor] _BaseColor("Base Color", Color) = (1, 1, 1, 1)
        _Speed("Cycles Per Second", Range(0.1, 4)) = 1
        _Wavelengths("Wavelengths Across", Range(1, 10)) = 5
        _Amp("Wave Height", Range(0.02, 0.3)) = 0.18
        _SessionOffset("Simulated Session (seconds)", Range(0, 200000)) = 0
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
                half  _Speed;
                half  _Wavelengths;
                half  _Amp;
                float _SessionOffset;
            CBUFFER_END

            Varyings Vert(Attributes IN)
            {
                Varyings OUT;
                OUT.positionCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.uv = IN.uv;
                return OUT;
            }

            // The line is the wave: bright where the pixel sits on the curve.
            half LineWave(float2 uv, float centerY, half amp, half wave)
            {
                float y = centerY - amp * wave;
                return 1.0 - smoothstep(0.0, 0.015, abs(uv.y - y));
            }

            half4 Frag(Varyings IN) : SV_Target
            {
                // The session offset is a time machine: it ages the clock
                // without waiting a day, so the failure is visible now.
                float t = _Time.y + _SessionOffset;

                // Raw time: the argument to sin keeps growing without bound,
                // so its float steps get coarser as the number grows.
                half waveRaw = sin((IN.uv.x * _Wavelengths - t * _Speed) * TWO_PI);

                // Wrapped: a 0..1 phase. The wave looks identical, because
                // whole extra turns of the sine are the same sine, but the
                // argument stays small, so it stays exact.
                half phase    = frac(t * _Speed);
                half waveWrap = sin((IN.uv.x * _Wavelengths - phase) * TWO_PI);

                half raw  = LineWave(IN.uv, 0.72, _Amp, waveRaw);
                half wrap = LineWave(IN.uv, 0.28, _Amp, waveWrap);

                half3 color = half3(0.95, 0.30, 0.45) * raw
                            + half3(0.20, 0.83, 0.59) * wrap;
                return half4(color * _BaseColor.rgb, _BaseColor.a);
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

uniform vec4 base_color : source_color = vec4(1.0);
// Cycles per second.
uniform float speed = 1.0;
// Wave crests across the quad.
uniform float wavelengths = 5.0;
// Wave height, in UV units.
uniform float amp = 0.18;
// A time added to the current time, for testing.
uniform float session_offset = 0.0;

// The line is the wave: bright where the pixel sits on the curve.
float line_wave(vec2 uv, float center_y, float wave_amount, float wave) {
    float y = center_y - wave_amount * wave;
    return 1.0 - smoothstep(0.0, 0.015, abs(uv.y - y));
}

void fragment() {
    // The session offset is a time machine: it ages the clock without waiting
    // a day, so the failure is visible now.
    float t = TIME + session_offset;

    // Raw time: the argument to sin keeps growing without bound, so its float
    // steps get coarser as the number grows.
    float wave_raw = sin((UV.x * wavelengths - t * speed) * 6.2831853);

    // Wrapped: a 0..1 phase. The wave looks identical, because whole extra
    // turns of the sine are the same sine, but the argument stays small.
    float phase = fract(t * speed);
    float wave_wrap = sin((UV.x * wavelengths - phase) * 6.2831853);

    float raw = line_wave(UV, 0.72, amp, wave_raw);
    float wrap = line_wave(UV, 0.28, amp, wave_wrap);

    vec3 color = vec3(0.95, 0.30, 0.45) * raw + vec3(0.20, 0.83, 0.59) * wrap;

    COLOR = vec4(color * base_color.rgb, base_color.a);
}
```

---

## 🔗 Related Chapters

[UVs & Time](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Time/ScrollingUVs.md) • [Blending over Time](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Time/TimeBlending.md) • [Time Wrapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Time/TimeWrapping.md)

**Related functions:** [Frac](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Frac.md) • [Fmod](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Fmod.md)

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
