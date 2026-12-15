# Shader Story

## Textures: Cubemaps

> A **cubemap** is six square textures glued to the faces of an invisible cube, and you sample it with a **direction** instead of a UV. One vector, and the answer is whatever color sits on the cube's surface where that vector points. It is the natural texture for anything that lives on a sphere: skies, reflections, and the inside of rooms.

```hlsl
TEXTURECUBE(_CubeMap);   SAMPLER(sampler_CubeMap);

half4 tex = SAMPLE_TEXTURECUBE(_CubeMap, sampler_CubeMap, dir);
```

---

### Six faces, one sphere of data

Each face of the cube stores one square view of the surrounding world, and the six together tile a sphere without the pinch of a single 2D map. The sample does not take a UV. It takes a normalized **3D direction**, and the hardware routes it to the correct face and interpolates inside it, so you think in terms of "what is the color of the sky in that direction" and the cube answers.

That is exactly what reflections need. A surface does not reflect a UV. It reflects a **direction**, the view direction mirrored around the surface normal. Hand that reflected direction to the cubemap and you get the color the surface should show, which is the entire classic cube reflection in one sample.

```hlsl
half3 view  = normalize(GetWorldSpaceViewDir(positionWS));
half3 refl  = reflect(-view, normalWS);
half3 sky   = SAMPLE_TEXTURECUBE(_CubeMap, sampler_CubeMap, refl).rgb;
```

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Basics/Cubemaps/DA_Textures_Basics_Cubemaps_Figure_01.png" alt="Shader Story: Textures - Cubemaps" title="Shader Story: Textures - Cubemaps">
</p>

### Where cubemaps show up

Three roles dominate. **Skies**: the cube is sampled with the raw view direction and rendered on a box around the world, the classic skybox. **Environment reflections**: the reflected direction sample above, the cheapest convincing metal and water in the library. **Environment lighting**: integrating the cube over the hemisphere around a normal gives ambient light, which is the cubemap underpinning of [Image Based Lighting](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/Ibl.md).

It is worth noting what the neighboring chapters do differently on purpose. [Matcap](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/Matcap.md) and [IBL](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/Ibl.md) in this library use 2D maps because a 2D lookup is cheaper and easier to art direct, trading the cube's correctness for the artist's control. The cube is the honest version. The 2D maps are the stylized one. Knowing both exist is the whole point.

Cubemaps also have a mip chain, one per face, and the sampler picks levels the same way the 2D rules in [Filtering & Mipmaps](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/FilteringMipmaps.md) do, so a distant reflection blurs and stabilizes the same way.

One last role, and it is the most gamey. Interior mapping, the next door neighbor in [Projections](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/InteriorMapping.md), turns the cube inside out and samples it from within to fake the rooms behind a window. Same asset type, opposite direction, very different trick.

---

### What the shader does

The shader samples a cubemap by direction and applies a Fresnel falloff, so the reflection reads strongest at the silhouette. The geometry stays still while the environment slides across the surface with the view angle.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Basics/Cubemaps/DA_Textures_Basics_Cubemaps_Schematic_01.svg" alt="Shader Story: Textures: Cubemaps - schematic" title="Shader Story: Textures: Cubemaps - schematic">
</p>
<p align="center"><em>Illustrative schematic: Reflection slides across the surface with the view angle.</em></p>

---

### Unity URP Shader Code

View direction, reflect, sample, and a Fresnel edge so the sky appears where it should. The [Fresnel](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/Fresnel.md) chapter is the reference for that last step.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
// Cubemaps: sampling the environment along a reflected direction.
//
// A cube map stores six faces around an origin, and SAMPLE_TEXTURECUBE takes a
// world space direction instead of UVs. The whole effect is one reflect() plus
// one sample; everything else here exists to build those two inputs correctly.
//
// Unity 6 / URP notes for real projects:
// - Directions must be normalized world space vectors. Feeding object space or
//   unnormalized data produces seams and wrong faces.
// - The default "_Skybox" cube property binds the active skybox, which is a
//   quick way to preview reflections before wiring up a real probe. For
//   shipping work sample an actual reflection probe instead (unity_SpecCube0
//   through GlossyEnvironment in Lighting.hlsl).
// - GetWorldSpaceViewDir returns the direction from the surface toward the
//   camera, so the reflect() input is its negation. Mixing that sign up is the
//   most common cubemap bug: reflections appear to move away from the camera.

Shader "DecompiledArt/Textures/Basics/Cubemaps/Cubemaps"
{
    Properties
    {
        // Cube properties accept a cube map asset or the built in skybox name.
        _CubeMap("Cube Map", Cube) = "_Skybox" {}
        [MainColor] _BaseColor("Base Color", Color) = (0.2, 0.3, 0.4, 1)
        // Keeps the effect subtle on surfaces that should barely reflect.
        _ReflectStrength("Reflection Strength", Range(0, 1)) = 1
        // Higher power concentrates reflections at grazing angles, the fake
        // Fresnel term. 3 to 5 reads as plastic or painted metal.
        _Power("Fresnel Power", Range(1, 8)) = 3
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

            TEXTURECUBE(_CubeMap);   SAMPLER(sampler_CubeMap);

            struct Attributes
            {
                float4 positionOS : POSITION;
                float3 normalOS   : NORMAL;
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                // Reflections need world space data, so both the position and
                // the normal are interpolated in world space rather than clip
                // space. Positions stay float: half precision visibly wobbles
                // on large worlds.
                float3 positionWS : TEXCOORD0;
                half3  normalWS   : TEXCOORD1;
            };

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                half  _ReflectStrength;
                half  _Power;
            CBUFFER_END

            Varyings Vert(Attributes IN)
            {
                Varyings OUT;
                OUT.positionCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.positionWS = TransformObjectToWorld(IN.positionOS.xyz);
                // World normal transform: the inverse transpose is handled
                // inside this helper, so non uniform scale will not skew it.
                OUT.normalWS   = TransformObjectToWorldNormal(IN.normalOS);
                return OUT;
            }

            half4 Frag(Varyings IN) : SV_Target
            {
                half3 n     = normalize(IN.normalWS);
                // Direction from the surface toward the camera.
                half3 view  = normalize(GetWorldSpaceViewDir(IN.positionWS));
                // Mirror the view direction around the normal: this is the
                // ray that samples the environment.
                half3 refl  = reflect(-view, n);

                half3 sky = SAMPLE_TEXTURECUBE(_CubeMap, sampler_CubeMap, refl).rgb;

                // Fake Fresnel: reflections strengthen at grazing angles.
                // The dot uses view (toward the camera), not -view: on facing
                // surfaces dot(n, view) is near 1 and fresnel falls to 0, while
                // at grazing angles it drops toward 0 and fresnel rises to 1.
                // Flipping that sign pins the term at full strength everywhere,
                // which reads as a uniformly mirrored surface. saturate guards
                // against backfacing interpolation artifacts.
                half fresnel = pow(1.0h - saturate(dot(n, view)), _Power);
                half3 color = _BaseColor.rgb + sky * fresnel * _ReflectStrength;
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

uniform samplerCube cube_map : source_color;
uniform vec4 base_color : source_color = vec4(0.2, 0.3, 0.4, 1.0);
uniform float reflect_strength = 1.0;
uniform float power = 3.0;

varying vec3 v_position_ws;
varying vec3 v_normal_ws;

void vertex() {
    v_position_ws = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
    v_normal_ws = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

void fragment() {
    vec3 n = normalize(v_normal_ws);
    vec3 view = normalize(CAMERA_POSITION_WORLD - v_position_ws);
    vec3 refl = reflect(-view, n);

    vec3 sky = texture(cube_map, refl).rgb;

    float fresnel = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), power);
    vec3 color = base_color.rgb + sky * fresnel * reflect_strength;

    ALBEDO = color;
    ALPHA = base_color.a;
}
```

---

## 🔗 Related Chapters

[Interior Mapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/InteriorMapping.md) • [Image Based Lighting](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/Ibl.md) • [Fresnel](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/Fresnel.md)

**Related functions:** [Dot](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Dot.md) • [Normalize](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Normalize.md)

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
