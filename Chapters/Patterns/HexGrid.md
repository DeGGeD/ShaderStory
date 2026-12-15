# Shader Story

## Patterns & Shapes: Hex Grid

> This pattern creates a hexagonal grid by distorting and tiling the UVs in a skewed coordinate system, using **frac()**, **floor()**, and **step()** to define the grid lines.
Great for **map overlays**, **stylized UI**, or **futuristic screen effects**.



```hlsl
uv -= 0.5;
uv.x *= aspect_ratio;
uv *= grid_scale;

uv.x /= sin(60°); // PI / 3.0
uv.y += floor(uv.x) * 0.5;
uv = abs(frac(uv) - 0.5);

mask = step(line_width, abs(1 - max(uv.x * 1.5 + uv.y, uv.y * 2.0)));
```

---

### Visual demo
This shader manipulates UVs into a distorted space that maps them into hex tiles. Each hex cell is computed from the local fragment position inside the tile, and line width is controlled with step() for sharp borders.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Patterns/DA_Patterns_HexGrid_Demo_01.gif" alt="Shader Story: Patterns - HexGrid" title="Shader Story: Patterns - HexGrid">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Patterns/DA_Patterns_HexGrid_Schematic_01.png" alt="Shader Story: Patterns - HexGrid" title="Shader Story: Patterns - HexGrid">
</p>

---
### Try it live

> A live hex grid with both tints and the border width exposed as knobs.

<!-- ss-note -->
**Live demo.** The interactive version runs on the site only: [open the live demo](https://DeGGeD.github.io/ShaderStory/Patterns/HexGrid/)
<!-- /ss-note -->

<!-- ss-demo
<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/HexGrid.js"></script>
-->

---

### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
Shader "DecompiledArt/Patterns/HexGrid/HexGrid"
{
    Properties
    {
        _Tint_01("Tint_01", Color) = (1,1,1,1)
        _Tint_02("Tint_02", Color) = (0,0,0,1)
        _HexGrid_Resolution("HexGrid_Resolution", Vector) = (640, 480, 0, 0)
        _HexGrid_LineWidth("HexGrid_LineWidth", Range(0.01, 0.5)) = 0.05
    }

    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline" = "UniversalPipeline" }

        Pass
        {
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag

            #pragma shader_feature_local _USEANIMATION_ON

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
            half4 _Tint_01;
            half4 _Tint_02;
            half2 _HexGrid_Resolution;
            half _HexGrid_LineWidth;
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
                half2 uvs_centered = IN.uvs - half2(0.5, 0.5);
                uvs_centered.x *= _HexGrid_Resolution.x / _HexGrid_Resolution.y;
                uvs_centered *= 5.0;

                uvs_centered.x /= sin(PI / 3.0);
                uvs_centered.y += floor(uvs_centered.x) / 2.0;
                uvs_centered = abs(frac(uvs_centered) - 0.5);
                
                half mask_hex = step(_HexGrid_LineWidth, abs(1 - max(uvs_centered.x * 1.5 + uvs_centered.y, uvs_centered.y * 2.0)));
                
                half3 col_output = lerp(_Tint_01.xyz, _Tint_02.xyz, mask_hex);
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
// CC BY-NC 4.0. The code is adapted for Godot 4.7 (canvas_item).

shader_type canvas_item;

uniform vec4 tint_01 : source_color = vec4(1.0, 1.0, 1.0, 1.0);
uniform vec4 tint_02 : source_color = vec4(0.0, 0.0, 0.0, 1.0);
uniform vec2 grid_resolution = vec2(640.0, 480.0);
uniform float line_width = 0.05;

void fragment() {
    // Aspect-corrected hex cells, half-row offset, edge distance mask.
    vec2 uvs_centered = UV - vec2(0.5, 0.5);
    uvs_centered.x *= grid_resolution.x / grid_resolution.y;
    uvs_centered *= 5.0;

    uvs_centered.x /= sin(3.14159 / 3.0);
    uvs_centered.y += floor(uvs_centered.x) / 2.0;
    uvs_centered = abs(fract(uvs_centered) - 0.5);

    float mask_hex = step(line_width, abs(1.0 - max(uvs_centered.x * 1.5 + uvs_centered.y, uvs_centered.y * 2.0)));

    vec3 col_output = mix(tint_01.rgb, tint_02.rgb, mask_hex);

    COLOR = vec4(col_output, 1.0);
}
```

---

## 🔗 Related Functions

[Frac](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Frac.md) • [Floor](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Floor.md) • [Step](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Step.md)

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
