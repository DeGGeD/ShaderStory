# Shader Story

## Derivatives Sample: Slope Detect

> This sample demonstrates how to use screen-space derivatives (ddx, ddy) to measure surface slope by analyzing how much the world-space Y position changes across pixels.
> This might be useful for **terrain-aware blending**, **snow accumulating** or **moss growing** on gentle slopes. You can mask or blend between two materials or tints based on slope intensity.

```hlsl
float dy_dx = ddx(worldPos.y);
float dy_dy = ddy(worldPos.y);
float slope = length(float2(dy_dx, dy_dy));
```

---

### Visual demo
This shader visualizes the slope of each surface fragment.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Derivatives/DA_Derivatives_SlopeDetect_Demo_01.gif" alt="Shader Story: Derivatives - Slope Detect" title="Shader Story: Derivatives - Slope Detect">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Derivatives/DA_Derivatives_SlopeDetect_Schematic_01.png" alt="Shader Story: Derivatives - Slope Detect" title="Shader Story: Derivatives - SLope Detect">
</p>

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.

Shader "DecompiledArt/Derivatives/SlopeDetect/SlopeDetect"
{
    Properties
    {
        _Tint_Flat("Tint Flat", Color) = (1,1,1,1)
        _Tint_Steep("Tint Steep", Color) = (0.2,0.8,1,1)
        _Slope_Threshold("Slope Threshold", Range(0.0, 0.005)) = 0.004
        _Slope_Blend("Slope Blend", Range(0.0, 0.005)) = 0.002
        
    }

    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline" = "UniversalPipeline" }

        Pass
        {
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            struct Attributes
            {
                float4 positionOS : POSITION;
                half3 normalOS   : NORMAL;
            };

            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                float3 positionWS  : TEXCOORD0;
            };

            CBUFFER_START(UnityPerMaterial)
            half _Slope_Threshold;
            half _Slope_Blend;
            half4 _Tint_Flat;
            half4 _Tint_Steep;
            CBUFFER_END

            Varyings vert (Attributes IN)
            {
                Varyings OUT;

                OUT.positionHCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.positionWS = TransformObjectToWorld(IN.positionOS.xyz);
                
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                half dy_dx = ddx(IN.positionWS.y);
                half dy_dy = ddy(IN.positionWS.y);

                half slopeMagnitude = length(half2(dy_dx, dy_dy));
                half slopeMask = smoothstep(_Slope_Threshold - _Slope_Blend, _Slope_Threshold + _Slope_Blend, slopeMagnitude);

                half3 col_output = lerp(_Tint_Flat.rgb, _Tint_Steep.rgb, slopeMask);
                return half4(col_output, 1.0);
            }

            ENDHLSL
        }
    }
}

```

### Godot Shader Code

```glsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Godot 4.7 (spatial).

shader_type spatial;
render_mode unshaded;

uniform vec4 tint_flat : source_color = vec4(1.0, 1.0, 1.0, 1.0);
uniform vec4 tint_steep : source_color = vec4(0.2, 0.8, 1.0, 1.0);
uniform float slope_threshold : hint_range(0.0, 0.005) = 0.004;
uniform float slope_blend : hint_range(0.0, 0.005) = 0.002;

varying vec3 v_position_ws;

void vertex() {
    v_position_ws = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
    float dy_dx = dFdx(v_position_ws.y);
    float dy_dy = dFdy(v_position_ws.y);
    float slope_magnitude = length(vec2(dy_dx, dy_dy));
    float slope_mask = smoothstep(slope_threshold - slope_blend, slope_threshold + slope_blend, slope_magnitude);
    vec3 col_output = mix(tint_flat.rgb, tint_steep.rgb, slope_mask);
    ALBEDO = col_output;
    ALPHA = 1.0;
}
```

## 🔗 Related Functions

[Length](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Length.md) • [Lerp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Lerp.md) • [Smoothstep](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md)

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
