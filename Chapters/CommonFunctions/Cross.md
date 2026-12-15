# Shader Story

## Common HLSL Functions: Cross

> cross(a, b) returns a vector that is perpendicular to both input vectors a and b, oriented according to the right-hand rule.
Note that the order of inputs matters. cross(a, b) is not the same as cross(b, a), as demonstrated in the visual demo.
> 
> It’s essential for calculating **surface tangents**, **bitangents**, **normal maps**, and various geometric operations in shaders.

```hlsl
float3 c = cross(vecA, vecB); // perpendicular to vecA and vecB

```

---

### Visual demo 
This shader demonstrates the cross() function by computing the perpendicular vector between the surface normal (in view space) and a tangent vector (assumed in tangent space as (1, 0, 0)). The resulting vector is visualized as color output, showing how cross products produce orthogonal directions.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Cross/DA_CommonFuncs_Cross_Demo_01.gif" alt="Shader Story: Function - Cross" title="Shader Story: Function - Cross">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Cross/DA_CommonFuncs_Cross_Schematic_01.png" alt="Shader Story: Function - Cross" title="Shader Story: Function - Cross">
</p>

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/CommonFunctions/Cross/Cross"
{
    Properties
    {
        [Toggle(CROSS_BXA)]_Cross_BxA("Cross_BxA", int) = 0
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" "RenderPipeline" = "UniversalPipeline" }

        Pass
        {
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag

            #pragma shader_feature_local CROSS_BXA

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            struct Attributes
            {
                float4 positionOS : POSITION;
                half3 normalOS   : NORMAL;
            };

            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                half3 normalVS    : TEXCOORD0;
                half3 tangentTS   : TEXCOORD1;
            };

            Varyings vert(Attributes IN)
            {
                Varyings OUT;

                half3 normalWS = TransformObjectToWorldNormal(IN.normalOS);

                OUT.normalVS = mul((float3x3)UNITY_MATRIX_V, normalWS);
                OUT.tangentTS = half3(1, 0, 0); // In tangent space, the tangent vector is always (1,0,0)

                OUT.positionHCS = TransformObjectToHClip(IN.positionOS.xyz);
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                #ifdef CROSS_BXA
                    half3 col_output = cross(IN.tangentTS, IN.normalVS);
                #else
                    half3 col_output = cross(IN.normalVS, IN.tangentTS);
                #endif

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

uniform bool cross_b_x_a = false;

varying vec3 v_normal_vs;

void vertex() {
    vec3 normal_ws = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
    v_normal_vs = (VIEW_MATRIX * vec4(normal_ws, 0.0)).xyz;
}

void fragment() {
    vec3 tangent_ts = vec3(1.0, 0.0, 0.0); // In tangent space, the tangent vector is always (1,0,0)
    vec3 col_output;
    if (cross_b_x_a) {
        col_output = cross(tangent_ts, v_normal_vs);
    } else {
        col_output = cross(v_normal_vs, tangent_ts);
    }
    ALBEDO = col_output;
}
```

## 🔗 Related Functions

[Dot](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Dot.md)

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
