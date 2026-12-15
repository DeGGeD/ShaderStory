# Shader Story

## Derivatives Sample: Harden Normals

> In this sample **screen-space derivatives** (`ddx`, `ddy`) and a **cross product** are used to calculate a new surface normal.
> By blending between the geometry normal and the derived normal, we can “harden” the appearance of shading. Might be useful for **toon lighting**, **stylized rendering**, or **normal flattening**.

```hlsl
float3 normal_hardened = normalize(cross(ddy(positionWS), ddx(positionWS)));
```

---

### Visual demo
This shader demonstrates how modifying normals with screen-space derivatives sharpens lighting transitions across surfaces. Especially noticeable on curved or smooth geometry.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Derivatives/DA_Derivatives_HardenNormals_Demo_01.gif" alt="Shader Story: Derivatives - HardenNormals" title="Shader Story: Derivatives - HardenNormals">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Derivatives/DA_Derivatives_HardenNormals_Schematic_01.png" alt="Shader Story: Derivatives - HardenNormals" title="Shader Story: Derivatives - HardenNormals">
</p>

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.

Shader "DecompiledArt/Derivatives/HardenNormals/HardenNormals"
{
    Properties
    {
        _NormalsFactor("NormalsFactor", Range(0.0, 1.0)) = 0.0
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
                float3 positionWS: TEXCOORD0;
                float3 normalWS : NORMAL;
            };

            CBUFFER_START(UnityPerMaterial)
            half _NormalsFactor;
            CBUFFER_END

            Varyings vert (Attributes IN)
            {
                Varyings OUT;
                OUT.positionHCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.positionWS = TransformObjectToWorld(IN.positionOS.xyz);
                OUT.normalWS = TransformObjectToWorldNormal(IN.normalOS);
                
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                half3 out_cross = normalize(cross(ddy(IN.positionWS), ddx(IN.positionWS)));
                half surface_factor = lerp(IN.normalWS, out_cross, _NormalsFactor).x;

                half4 col_output = half4(surface_factor.xxx, 1.0);
                return col_output;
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

uniform float normals_factor : hint_range(0.0, 1.0) = 0.0;

varying vec3 v_position_ws;
varying vec3 v_normal_ws;

void vertex() {
    v_position_ws = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
    v_normal_ws = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

void fragment() {
    vec3 out_cross = normalize(cross(dFdy(v_position_ws), dFdx(v_position_ws)));
    vec3 lerped = mix(v_normal_ws, out_cross, normals_factor);
    ALBEDO = vec3(lerped.x);
    ALPHA = 1.0;
}
```

## 🔗 Related Functions

[Cross](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Cross.md) • [Normalize](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Normalize.md) • [Lerp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Lerp.md) • [Step](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Step.md)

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
