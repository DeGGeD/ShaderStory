# Shader Story

## Vertex Animation: Data Sources

> Every input that drives vertex motion has an owner. **Material properties**, **vertex colors and UVs**, **per-instance data**, and **global shader properties** are four different scopes with four different update costs. Picking the smallest stable data path that satisfies the control, and writing the convention down, is what keeps vertex animation maintainable.



```hlsl
// The convention is the contract:
float3 pivot = lerp(_BoundsMin, _BoundsMax, color.rgb);  // baked per-vertex
float influence = color.a;  // baked per-vertex
float phase = frac(_Time.y * _Speed + _PhaseOffset);  // artist-tuned property
float3 wind = _WindDirectionWS;  // shared global, set from C#
```

---

### The data hierarchy

Everything a vertex shader can read falls into tiers, from "baked forever" to "changes every frame":

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/DataSources/DA_VertexAnim_DataSources_Figure_01.png" alt="Shader Story: Vertex Animation - Data Sources" title="Shader Story: Vertex Animation - Data Sources">
</p>

Camera data exists too, but it belongs to view-dependent effects, not to physically grounded deformation.

### Where custom motion data should live

The rule: **pick the smallest stable data path that satisfies the control.**

Data that is painted or baked per vertex and rarely changes lives in **vertex colors, UVs, or custom streams**: masks, stiffness, pivot weights, phase offsets. Parameters an artist tunes for the whole material belong to **material properties**: amplitude, frequency, direction, noise scale. Anything that differs per placed object, like a random seed or a bend multiplier, wants **per-object or instanced data**. Values that belong to a shared system, wind or player position or impact points, are **global shader properties**. Only data that is large or changing every frame earns a **buffer**, at the cost of extra setup and an extra memory read.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/DataSources/DA_VertexAnim_DataSources_Figure_02.png" alt="Shader Story: Vertex Animation - Data Sources" title="Shader Story: Vertex Animation - Data Sources">
</p>

### The production lesson

> **A lot of vertex motion bugs are not math bugs. They are undocumented data-ownership bugs.**

If UV2.x means pivot weight, vertex-color red means stiffness, and alpha means phase, *write that convention down*. Document the valid range and how the shader decodes it. A shader can be brilliant and still rot in three months if only one person remembers what the channels mean.

---

### Visual demo
The same traveling wave, driven by data from each scope: the property changes the whole material, the vertex color changes only where painted, the per-instance value changes only that object, and the global moves everything in agreement.

And the production side of that, where the data actually comes from. This is the demo asset in the DCC: the source sculpt, the painted vertex-color influence, the same influence as raw per-vertex values in the data table, and a UV-space texture source on the right. What reads as "a painted falloff" in the viewport is just four numbers per vertex, and the shader is only a decoder for whatever convention those numbers follow.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/VertexAnimation/DataSources/DA_VertexAnim_DataSources_Sources_01.png" alt="Shader Story: Vertex Animation - Data Sources" title="Shader Story: Vertex Animation - Data Sources">
</p>

<p align="center"><em>The demo asset's motion data as authored: painted vertex colors, the same values as raw data, and the UV-space texture.</em></p>

---

### Unity URP Shader Code
Four data scopes, one wave. Each scope drives its own layer of displacement so you can see exactly what each ownership model does, and where the conventions have to be written down.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/VertexAnimation/DataSources/DataSources"
{
    Properties
    {
        [MainColor] _BaseColor("Base Color", Color) = (0.7, 0.85, 1.0, 1.0)

        [Header(Material scope)]
        _Speed("Speed", Float) = 1.0
        _Amplitude("Amplitude", Float) = 0.15

        [Header(Vertex scope)]
        _ColorInfluenceScale("Vertex Color A Influence", Range(0.0, 2.0)) = 1.0

        [Header(Instance scope)]
        [PerRendererData] _InstanceOffset("Instance Phase Offset", Range(0.0, 1.0)) = 0.0

        [Header(Global scope)]
        _GlobalWindX("Global Wind X (set from C#)", Range(-1.0, 1.0)) = 0.0
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" "RenderPipeline" = "UniversalPipeline" "Queue" = "Geometry" }

        Pass
        {
            Name "Forward"
            Tags { "LightMode" = "UniversalForward" }

            HLSLPROGRAM
            #pragma target 4.5
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            struct Attributes
            {
                float4 positionOS : POSITION;
                half3 normalOS : NORMAL;
                half4 color : COLOR;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                half3 normalWS : TEXCOORD0;
                half scopeDebug : TEXCOORD1;
            };

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                half _Speed;
                half _Amplitude;
                half _ColorInfluenceScale;
                half _GlobalWindX;
            CBUFFER_END

            // A per-instance property lives in its own buffer so instanced
            // draw calls can override it without splitting the batch.
            UNITY_INSTANCING_BUFFER_START(PerInstance)
                UNITY_DEFINE_INSTANCED_PROP(half, _InstanceOffset)
            UNITY_INSTANCING_BUFFER_END(PerInstance)

            // Stable hash fallback: objects without an explicit override still
            // get a deterministic per-object phase from where they were placed.
            float Hash13(float3 value)
            {
                value = frac(value * 0.1031);
                value += dot(value, value.yzx + 33.33);
                return frac((value.x + value.y) * value.z);
            }

            Varyings vert(Attributes IN)
            {
                Varyings OUT;

                UNITY_SETUP_INSTANCE_ID(IN);

                float3 positionOS = IN.positionOS.xyz;

                // One bounded phase, one shared clock:
                half phase = frac(_Time.y * _Speed) * TWO_PI;

                // Instance scope: stable random from object position,
                // plus any explicit per-renderer override.
                float3 objectPivotWS = TransformObjectToWorld(float3(0.0, 0.0, 0.0));
                half seed = (half)Hash13(objectPivotWS);
                half instOverride = UNITY_ACCESS_INSTANCED_PROP(PerInstance, _InstanceOffset);
                phase += (seed + instOverride) * TWO_PI;

                // Vertex scope: painted influence, e.g. 0 at the root, 1 at the tip.
                half influence = saturate(IN.color.a * _ColorInfluenceScale);

                // Global scope: a shared wind vector agreed on by every object.
                half3 windDirOS = normalize(half3(_GlobalWindX, 0.0h, 0.0h) + half3(1.0h, 0.0h, 0.0h));

                half wave = sin(phase + positionOS.x * 4.0);
                positionOS += windDirOS * (wave * _Amplitude * influence);

                OUT.positionHCS = TransformObjectToHClip(positionOS);
                OUT.normalWS = TransformObjectToWorldNormal(IN.normalOS);
                OUT.scopeDebug = influence;
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                half3 normalWS = normalize(IN.normalWS);
                half ndl = saturate(dot(normalWS, normalize(half3(0.35h, 0.8h, 0.2h))));
                half lit = 0.25h + 0.75h * ndl;

                // A thin rim shows the painted influence so the data is visible.
                half3 color = _BaseColor.rgb * lit * (0.8h + 0.6h * IN.scopeDebug);
                return half4(color, _BaseColor.a);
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

uniform vec4 base_color : source_color = vec4(0.7, 0.85, 1.0, 1.0);

// Material scope:
uniform float speed = 1.0;
uniform float amplitude = 0.15;

// Vertex scope: how strongly the painted vertex-color alpha drives the mask.
uniform float color_influence_scale = 1.0;

// Instance scope: explicit per-renderer phase offset. Godot has no instanced
// property buffers; the override arrives as a plain material parameter set
// per renderer from the game code.
uniform float instance_phase_offset = 0.0;

// Global scope: a shared wind vector, set from the game code.
uniform float global_wind_x = 0.0;

const float TWO_PI = 6.28318530718;

varying vec3 v_normal_ws;
varying float v_influence;

// Stable hash fallback: objects without an explicit override still
// get a deterministic per-object phase from where they were placed.
// The hash is pure math on a parameter, so no built-in access is needed.
float hash13(vec3 value) {
    value = fract(value * 0.1031);
    value += dot(value, value.yzx + 33.33);
    return fract((value.x + value.y) * value.z);
}

void vertex() {
    // One bounded phase, one shared clock:
    float phase = fract(TIME * speed) * TWO_PI;

    // Instance scope: stable random from object position,
    // plus any explicit per-renderer override.
    vec3 object_pivot_ws = (MODEL_MATRIX * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float seed = hash13(object_pivot_ws);
    phase += (seed + instance_phase_offset) * TWO_PI;

    // Vertex scope: painted influence, e.g. 0 at the root, 1 at the tip.
    float influence = clamp(COLOR.a * color_influence_scale, 0.0, 1.0);
    v_influence = influence;

    // Global scope: a shared wind vector agreed on by every object.
    vec3 wind_dir_os = normalize(vec3(global_wind_x, 0.0, 0.0) + vec3(1.0, 0.0, 0.0));
    float wave = sin(phase + VERTEX.x * 4.0);
    VERTEX += wind_dir_os * (wave * amplitude * influence);

    v_normal_ws = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

void fragment() {
    vec3 normal_ws = normalize(v_normal_ws);
    float ndl = clamp(dot(normal_ws, normalize(vec3(0.35, 0.8, 0.2))), 0.0, 1.0);
    float lit = 0.25 + 0.75 * ndl;

    // A thin rim shows the painted influence so the data is visible.
    vec3 color = base_color.rgb * lit * (0.8 + 0.6 * v_influence);
    ALBEDO = color;
    ALPHA = base_color.a;
}
```

And the other half of the contract, setting the global from C#:

```csharp
// A global belongs to a shared system: wind, player position, impact points.
MaterialPropertyBlock block = new MaterialPropertyBlock();

void Update()
{
    Vector3 wind = Vector3.right * Mathf.Sin(Time.time * 0.4f) * 0.8f;
    block.SetFloat("_GlobalWindX", wind.x);
    renderer.SetPropertyBlock(block);  // no material instance, batching survives
}
```

> A `MaterialPropertyBlock` keeps per-object values out of material instances; the same reason per-instance variation must not create unique materials (see [Instancing](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Shipping/Instancing.md)).

---

## 🔗 Related Chapters

[Coordinate Spaces](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/CoordinateSpaces.md) • [Procedural Masks](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Masks/ProceduralMasks.md) • [Authored Masks](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Masks/AuthoredMasks.md) • [Instancing](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Shipping/Instancing.md)

**Related functions:** [Lerp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Lerp.md) • [Frac](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Frac.md) • [Normalize](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Normalize.md)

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
