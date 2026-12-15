# Shader Story

## Derivatives Sample: Silhouette

> In this sample, screen-space derivatives (ddx, ddy) are used to estimate changes in surface normals and depth across neighboring pixels.
> These values detect edges or silhouettes: orientation and depth change rapidly there.
> This technique is useful for **stylized outlines**, **non-photorealistic rendering (NPR)**, and **post-process edge detection effects**.

```hlsl
half normalDiff = length(ddx(normalWS) + ddy(normalWS));
half depthDiff = length(float2(ddx(depth), ddy(depth)));
```

---

### Visual demo
This shader flags geometry edges and silhouettes by measuring changes in surface normals and depth across the screen.
The stronger the difference, the brighter the output, making silhouettes pop naturally from the background.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Derivatives/DA_Derivatives_Silhouette_Demo_01.gif" alt="Shader Story: Derivatives - Silhouette" title="Shader Story: Derivatives - Silhouette">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Derivatives/DA_Derivatives_Silhouette_Schematic_01.png" alt="Shader Story: Derivatives - Silhouette" title="Shader Story: Derivatives - Silhouette">
</p>

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.

Shader "DecompiledArt/Derivatives/Silhouette/Silhouette"
{
    Properties
    {
        _EdgeFactor("EdgeFactor", Range(0.0, 0.1)) = 0.025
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
                float3 normalOS : NORMAL;
            };

            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                float3 normalWS : NORMAL;
                float4 screenPos :TEXCOORD0;
            };

            CBUFFER_START(UnityPerMaterial)
            half _EdgeFactor;
            CBUFFER_END

            TEXTURE2D(_CameraDepthTexture);
            SAMPLER(sampler_CameraDepthTexture);

            Varyings vert (Attributes IN)
            {
                Varyings OUT;
                OUT.positionHCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.normalWS = TransformObjectToWorldNormal(IN.normalOS);
                OUT.screenPos = ComputeScreenPos(OUT.positionHCS);
                
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                float2 screenUV = IN.screenPos.xy / IN.screenPos.w;
                
                float rawDepth = SAMPLE_TEXTURE2D(_CameraDepthTexture, sampler_CameraDepthTexture, screenUV).r;
                float linearDepth = Linear01Depth(rawDepth, _ZBufferParams);

                half depthDiff = length(float2(ddx(linearDepth), ddy(linearDepth)));
                half normalDiff = length(ddx(IN.normalWS) + ddy(IN.normalWS));

                half edge = smoothstep(_EdgeFactor - 0.01, _EdgeFactor + 0.01, normalDiff + depthDiff);

                return half4(edge.xxx, 1.0);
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

uniform float edge_factor : hint_range(0.0, 0.1) = 0.025;

varying vec3 v_normal_ws;
varying float v_view_depth;

void vertex() {
    v_normal_ws = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
    v_view_depth = -(MODELVIEW_MATRIX * vec4(VERTEX, 1.0)).z;
}

void fragment() {
    float depth_diff = length(vec2(dFdx(v_view_depth), dFdy(v_view_depth)));
    float normal_diff = length(dFdx(v_normal_ws) + dFdy(v_normal_ws));
    float edge = smoothstep(edge_factor - 0.01, edge_factor + 0.01, normal_diff + depth_diff);
    ALBEDO = vec3(edge);
    ALPHA = 1.0;
}
```

## 🔗 Related Functions

[Length](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Length.md) • [Normalize](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Normalize.md) • [Smoothstep](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md)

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
