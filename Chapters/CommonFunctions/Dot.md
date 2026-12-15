# Shader Story

## Common HLSL Functions: Dot

> dot(a, b) returns the cosine of the angle between two normalized vectors, scaled by their lengths.
> It's useful for: **lighting calculations**, **Fresnel effects**, **Edge detection**

```hlsl
float d = dot(normalize(vecA), normalize(vecB)); // returns -1 to 1

```

---

### Visual demo 
This shader demonstrates the dot() function by computing the angle between the surface normal and a user-defined light direction. It shades the surface from dark (opposite) to bright (aligned), producing a soft lighting effect based on vector alignment.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Dot/DA_CommonFuncs_Dot_Demo_01.gif" alt="Shader Story: Function - Dot" title="Shader Story: Function - Dot">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/CommonFunctions/Dot/DA_CommonFuncs_Dot_Schematic_01.png" alt="Shader Story: Function - Dot" title="Shader Story: Function - Dot">
</p>

---

### Try it live

> The same dot product, live: drag the light direction around the sphere.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/CommonFunctions/Dot/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/Dot.js"></script>
-->

---
### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/CommonFunctions/Dot/Dot"
{
    Properties
    {
        _LightDir("Light Direction", Vector) = (0, 1, 0, 0)
        _Tint_01("Tint_01", Color) = (0, 0, 0.2, 1)
        _Tint_02("Tint_02", Color) = (1, 1, 1, 1)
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
                half3 normalOS : NORMAL;
            };

            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                half3 normalWS : NORMAL;
            };

            CBUFFER_START(UnityPerMaterial)
            half3 _LightDir;
            half4 _Tint_01;
            half4 _Tint_02;
            CBUFFER_END

            Varyings vert (Attributes IN)
            {
                Varyings OUT;

                OUT.positionHCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.normalWS = TransformObjectToWorldNormal(IN.normalOS);
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                half3 n = normalize(IN.normalWS);
                half3 l = normalize(_LightDir);

                half d = saturate(dot(n, l));

                half3 col_output = lerp(_Tint_01.rgb, _Tint_02.rgb, d);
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

uniform vec3 light_dir = vec3(0.0, 1.0, 0.0);
uniform vec4 tint_01 = vec4(0.0, 0.0, 0.2, 1.0);
uniform vec4 tint_02 = vec4(1.0, 1.0, 1.0, 1.0);

varying vec3 v_normal_ws;

void vertex() {
    v_normal_ws = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

void fragment() {
    vec3 n = normalize(v_normal_ws);
    vec3 l = normalize(light_dir);

    float d = clamp(dot(n, l), 0.0, 1.0);

    vec3 col_output = mix(tint_01.xyz, tint_02.xyz, d);
    ALBEDO = col_output;
}
```

## 🔗 Related Functions

[Step](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Step.md) •
[Smoothstep](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md) • 
[Lerp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Lerp.md)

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
