# Shader Story

## Patterns & Shapes: Stripes

> **frac()**, **step()**, and multiplicative masking are used here to generate a clean, tileable stripes pattern.
Perfect for **procedural scanlines**, **stylized grid overlays**, or **patterned transitions**.



```hlsl
half2 uvTiled = frac(uv * tiling + offset);
half2 maskA = step(edge, uvTiled);
half2 maskB = step(edge, 1.0 - uvTiled);
half col_output = maskA.x * maskA.y * maskB.x * maskB.y;
```

---

### Visual demo
This pattern uses fractional tiling of UVs to repeat a shape, then masks out the center of each tile using step() against both sides.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Patterns/DA_Patterns_Stripes_Demo_01.gif" alt="Shader Story: Patterns - Stripes" title="Shader Story: Patterns - Stripes">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Patterns/DA_Patterns_Stripes_Schematic_01.png" alt="Shader Story: Patterns - Stripes" title="Shader Story: Patterns - Stripes">
</p>


### Try it live

> Two step()s per axis carve the cells. Drag the tiling and the edge offset.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/Patterns/Stripes/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/Stripes.js"></script>
-->

---

### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/Patterns/Stripes/Stripes"
{
    Properties
    {
        _Tiling_XY_Offset_ZW("Tiling_XY_Offset_ZW", Vector) = (5.0, 5.0, 0.0, 0.0)
        _EdgeOffset("EdgeOffset", Range(0.0, 0.5)) = 0.15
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
                half2 uvs : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                half2 uvs : TEXCOORD0;
            };

            CBUFFER_START(UnityPerMaterial)
            half4 _Tiling_XY_Offset_ZW;
            half _EdgeOffset;
            CBUFFER_END

            Varyings vert (Attributes IN)
            {
                Varyings OUT;
                OUT.positionHCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.uvs = IN.uvs;
                
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                half2 uvs = frac(IN.uvs * _Tiling_XY_Offset_ZW.xy + _Tiling_XY_Offset_ZW.zw);

                half2 a = step(_EdgeOffset, uvs);
                half2 b = step(_EdgeOffset, (1 - uvs));
                half col_output = a.x * a.y * b.x * b.y;

                return half4(col_output.xxx, 1.0);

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
// CC BY-NC 4.0. The code is adapted for Godot 4.7 (canvas_item).

shader_type canvas_item;

uniform vec4 tiling_offset = vec4(5.0, 5.0, 0.0, 0.0);
uniform float edge_offset = 0.15;

void fragment() {
    // Wrapped sawtooth UVs thresholded on both edges: a squared wave.
    vec2 uvs = fract(UV * tiling_offset.xy + tiling_offset.zw);

    vec2 a = step(edge_offset, uvs);
    vec2 b = step(edge_offset, 1.0 - uvs);
    float col_output = a.x * a.y * b.x * b.y;

    COLOR = vec4(vec3(col_output), 1.0);
}
```

---

## 🔗 Related Functions

[Frac](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Frac.md) • [Step](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Step.md)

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
