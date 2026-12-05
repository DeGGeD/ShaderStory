# Shader Story

## Patterns & Shapes: Whirl

> This pattern uses **polar coordinates**, angle, and radius combined with **frac()** and **step()** to create a swirling, tileable whirl effect.
Great for dynamic backgrounds, stylized distortions, or rotational transitions.



```hlsl
half2 uvs_centered = uv - 0.5;
half angle = atan2(uvs_centered.y, uvs_centered.x);
half radius = length(uvs_centered);

half whirl_coords = _Whirl_Density * angle + _Whirl_Twist * radius * 6.2831;
half mask_whirl = step(0.5, frac(whirl_coords / 3.14159));
```

---

### Visual demo
This shader converts UVs into polar coordinates, then modulates the pattern by combining angular and radial components. Using frac() and step() produces a clean, alternating swirl pattern with controllable density and twist.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Patterns/DA_Patterns_Whirl_Demo_01.gif" alt="Shader Story: Patterns - Whirl" title="Shader Story: Patterns - Whirl">
</p>

### Node logic (engine-agnostic)
<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Patterns/DA_Patterns_Whirl_Schematic_01.png" alt="Shader Story: Patterns - Whirl" title="Shader Story: Patterns - Whirl">
</p>


### Try it live

> Density and twist drive the spiral wedges, exactly like the URP knobs.

<div class="wgpu-demo" id="wgpu-demo"></div>
<script src="__DEMO_ASSETS__/webgpu-demo.js"></script>
<script src="__DEMO_ASSETS__/pages/Whirl.js"></script>

---

### Unity URP Shader Code

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.

Shader "DecompiledArt/Patterns/Whirl/Whirl"
{
    Properties
    {
        _Tint_01("Tint_01", Color) = (1,1,1,1)
        _Tint_02("Tint_02", Color) = (0,0,0,1)
        _Whirl_Density("Whirl_Density", Range(1.0, 30.0)) = 10.0
        _Whirl_Twist("Whirl_Twist", Range(0.0, 10.0)) = 5.0
    }

    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline" = "UniversalPipeline" }

        Pass
        {            
            ...
            

            half4 frag(Varyings IN) : SV_Target
            {
                half2 uvs_centered = IN.uvs - 0.5;
                half angle = atan2(uvs_centered.y, uvs_centered.x);
                half radius = length(uvs_centered);

                half whirl_coords = _Whirl_Density * angle + _Whirl_Twist * radius * 6.2831;
                half mask_whirl = step(0.5, frac(whirl_coords / 3.14159));

                half3 col_output = lerp(_Tint_01.rgb, _Tint_02.rgb, mask_whirl);
                return half4(col_output, 1.0);
            }

            ENDHLSL
        }
    }
}

```

## 🔗 Related Functions

[Frac](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Frac.md) • [Step](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Step.md)

---

## ❤️ Support Shader Story

If this article helped you, consider supporting the project on Patreon: you'll get access to the related source files and reference cheat-sheets.

<p align="center">
  <a href="https://www.patreon.com/decompiled_art" target="_blank">
    <img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Github/ShaderStory_Github_Patreon.jpg" alt="DecompiledArt on Patreon">
  </a>
  <a href="https://www.buymeacoffee.com/shaderstory" target="_blank">
    <img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Github/ShaderStory_Github_BuyMeACoffee.png" alt="DecompiledArt on Buy Me a Coffee">
  </a>
</p>

Your support helps keep this library open and free for everyone.
