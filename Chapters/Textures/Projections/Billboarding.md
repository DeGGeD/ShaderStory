# Shader Story

## Textures: Billboarding

> A **billboard** is geometry that refuses to be seen from the side. Leaves, fire, pickups, health bars above heads: all of them should turn to face the camera no matter where you walk. Billboarding does that in the vertex stage, in a few lines, without the object's transform ever knowing.

```hlsl
// Rebuild the quad in the view frame, keep only x and y, done:
float3 viewPos = TransformWorldToView(centerWS);  // Unity 6: float3 in, float3 out
viewPos.xy    += IN.positionOS.xy;   // local offset, now camera aligned
OUT.positionCS = TransformWViewToHClip(viewPos);
```

---

### Why not just rotate the object

The obvious answer is to make the object look at the camera every frame, a rotation computed on the CPU. It works, and it is wrong for the moment you have a thousand of them, because each one is a transform update, a CPU cost per object per frame, and a CPU to GPU round trip for data the GPU already has. The shader knows where the camera is, in a constant it already uses every frame, so the rotation can happen where the data lives.

The construction the book by Pêcheux walks through, and the one this chapter uses, is elegant because it never builds a rotation matrix. Take the object's center, convert it to **view space**, throw away the x and y of that view space position and keep the z depth, then add the vertex's local x and y offset back in. In view space, the camera's forward is the z axis and the screen axes are x and y, so a quad built from local x and y at that spot is, by definition, facing the camera. Convert to clip space and you are done:

```hlsl
// Center of the object, carried along in view space.
float3 centerVS = TransformWorldToView(TransformObjectToWorld(float3(0, 0, 0)));

// The vertex: same spot, but its local x and y now live in the screen plane.
float3 posVS = centerVS;
posVS.x += IN.positionOS.x;
posVS.y += IN.positionOS.y;
// posVS.z is left alone, so the quad sits at the object's depth

OUT.positionCS = TransformWViewToHClip(posVS);
```

The quad's local z is ignored, because the quad is flat and a full billboard has no depth to speak of. Every vertex ends up on the screen plane at the object's distance, which is exactly "a piece of 2D content anchored at a 3D point".

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Projections/Billboarding/DA_Textures_Projections_Billboarding_Figure_01.png" alt="Shader Story: Textures - Billboarding" title="Shader Story: Textures - Billboarding">
</p>

### The variations you will actually meet

A **full billboard** is the version above, the quad turns on every axis. A **cylindrical billboard** locks one axis, usually world up: the quad swings to face the camera around the vertical axis only, so it never tips, which is the right choice for signs, trees, and anything that should respect the horizon. The cylindrical version keeps the local y and rotates x and z with the horizontal view angle instead of rebuilding in the view frame. And a **screen aligned plane** is a billboard taken to its conclusion: the quad is rebuilt to sit at a fixed screen size no matter the distance, the classic sprite that stays readable from any range, which is a health bar's whole job.

The trade to remember: a billboard is a plane, and a plane from the side is nothing. The technique buys you guaranteed readability by giving up silhouette, so it belongs on things that are flat to look at anyway, leaves, smoke, icons. Put it on a character and you have made a poster, which is sometimes the point, usually not.

For the UV side of a billboard, see [Sprite-Space UVs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/SpriteSpaceUVs.md): the geometry that always faces the camera is exactly the geometry whose texture should fill it corner to corner.

---

### What the shader does

The shader billboards the mesh to face the camera, with a cylindrical variant that swings but never tips. The full and cylindrical variants on a toggle show the visible difference the lock makes.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Textures/Projections/Billboarding/DA_Textures_Projections_Billboarding_Schematic_01.svg" alt="Shader Story: Textures: Billboarding - schematic" title="Shader Story: Textures: Billboarding - schematic">
</p>
<p align="center"><em>Illustrative schematic: Full billboards face the camera; cylindrical swings without tipping.</em></p>

---

### Unity URP Shader Code

The view frame rebuild with a toggle for full, cylindrical, and off, so the difference is visible on the same quad.

```hlsl
// This shader comes from Shader Story, an open educational shader library by
// Decompiled Art (https://github.com/DeGGeD/ShaderStory), licensed under
// CC BY-NC 4.0. The code is adapted for Unity 6 and URP 17.0.
// Billboarding: keeping a quad pointed at the camera.
//
// Grass, trees, particles, and UI in 3D space all lean on billboards. The idea
// is to rebuild the vertex position in the view frame so the quad's local x
// and y always land in the screen plane while its depth stays put. Three modes
// cover most needs: off (plain transform), full billboard, and cylindrical
// (yaw only, so tall objects do not tip over when the camera rises).
//
// Unity 6 / URP notes for real projects:
// - The blend state below is premultiply (Blend One OneMinusSrcAlpha), so the
//   fragment output must already be multiplied by alpha. If your texture is
//   straight alpha, either premultiply in the shader or switch to
//   Blend SrcAlpha OneMinusSrcAlpha. Mixing these up produces halos.
// - Cylindrical mode assumes world up is +Y and the object has no roll. For
//   objects on moving platforms, pass the rotation from C# instead of deriving
//   it from positions.
// - Sorting: transparent billboards still sort per renderer. For dense fields
//   (grass) prefer alpha clip with ZWrite On over true transparency; it sorts
//   for free and plays well with instancing.

Shader "DecompiledArt/Textures/Projections/Billboarding/Billboarding"
{
    Properties
    {
        _MainTex("Texture", 2D) = "white" {}
        [MainColor] _BaseColor("Base Color", Color) = (1, 1, 1, 1)
        [Enum(Off,0,Full,1,Cylindrical,2)] _Mode("Mode", Float) = 1
    }

    SubShader
    {
        Tags { "RenderType" = "Transparent" "RenderPipeline" = "UniversalPipeline" "Queue" = "Transparent" }
        Cull Off   // billboards can end up facing away depending on mode and pivot

        Pass
        {
            Name "ForwardOnly"
            Tags { "LightMode" = "UniversalForward" }
            Blend One OneMinusSrcAlpha   // premultiplied alpha: frag must output rgb * a
            ZWrite Off                   // standard for transparent quads

            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            TEXTURE2D(_MainTex);   SAMPLER(sampler_MainTex);

            struct Attributes
            {
                float4 positionOS : POSITION;
                float2 uv         : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float2 uv         : TEXCOORD0;
            };

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                half  _Mode;
            CBUFFER_END

            Varyings Vert(Attributes IN)
            {
                Varyings OUT;
                OUT.uv = IN.uv;

                // The object's center in world space anchors the billboard.
                float3 centerWS = TransformObjectToWorld(float3(0, 0, 0));

                if (_Mode < 0.5h)
                {
                    // Off: the plain transform, useful as a reference mode.
                    OUT.positionCS = TransformObjectToHClip(IN.positionOS.xyz);
                }
                else if (_Mode < 1.5h)
                {
                    // Full billboard: move the center into view space, then add
                    // the local x and y offsets there. In view space those axes
                    // are already screen aligned, and keeping z untouched holds
                    // the quad at the object's depth. Unity 6 signatures:
                    // TransformWorldToView takes and returns float3, and the
                    // view->clip helper is named TransformWViewToHClip.
                    float3 posVS = TransformWorldToView(centerWS);
                    posVS.x += IN.positionOS.x;
                    posVS.y += IN.positionOS.y;
                    OUT.positionCS = TransformWViewToHClip(posVS);
                }
                else
                {
                    // Cylindrical: rotate around world up only. The angle comes
                    // from the horizontal direction to the camera, so the quad
                    // yaws to face you but never pitches or rolls.
                    float3 toCamWS = _WorldSpaceCameraPos - centerWS;
                    float  angle   = atan2(toCamWS.x, toCamWS.z);
                    float  c       = cos(angle);
                    float  s       = sin(angle);
                    // Standard Y rotation applied to the local offset.
                    float3 rotated = float3(IN.positionOS.x * c - IN.positionOS.z * s,
                                             IN.positionOS.y,
                                             IN.positionOS.x * s + IN.positionOS.z * c);
                    OUT.positionCS = TransformWorldToHClip(centerWS + rotated);
                }
                return OUT;
            }

            half4 Frag(Varyings IN) : SV_Target
            {
                half4 tex = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, IN.uv);
                // Premultiply: the blend state expects rgb already scaled by a.
                half3 color = _BaseColor.rgb * tex.rgb * (tex.a * _BaseColor.a);
                return half4(color, tex.a * _BaseColor.a);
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
render_mode unshaded, cull_disabled;

uniform sampler2D main_tex : source_color;
uniform vec4 base_color : source_color = vec4(1.0);
// 0 = Off, 1 = Full, 2 = Cylindrical.
uniform int mode = 1;

varying vec2 v_uv;

void vertex() {
    v_uv = UV;

    vec3 center_ws = (MODEL_MATRIX * vec4(0.0, 0.0, 0.0, 1.0)).xyz;

    if (mode == 1) {
        // Full billboard: rebuild the quad in the view frame so its local x and
        // y always land in the screen plane while its depth stays put.
        vec3 cam_right = vec3(VIEW_MATRIX[0][0], VIEW_MATRIX[1][0], VIEW_MATRIX[2][0]);
        vec3 cam_up = vec3(VIEW_MATRIX[0][1], VIEW_MATRIX[1][1], VIEW_MATRIX[2][1]);
        vec3 pos_ws = center_ws + cam_right * VERTEX.x + cam_up * VERTEX.y;
        VERTEX = (inverse(MODEL_MATRIX) * vec4(pos_ws, 1.0)).xyz;
    } else if (mode == 2) {
        // Cylindrical: rotate around world up only, so tall objects do not tip
        // over when the camera rises.
        vec3 toCam = vec3(CAMERA_POSITION_WORLD.x, 0.0, CAMERA_POSITION_WORLD.z) - vec3(center_ws.x, 0.0, center_ws.z);
        float angle = atan(toCam.x, toCam.z);
        float c = cos(angle);
        float s = sin(angle);
        vec3 rotated = vec3(VERTEX.x * c - VERTEX.z * s, VERTEX.y, VERTEX.x * s + VERTEX.z * c);
        VERTEX = (MODEL_MATRIX * vec4(rotated, 1.0)).xyz;
    }
    // mode == 0 (Off): the plain transform, useful as a reference mode.
}

void fragment() {
    vec4 tex = texture(main_tex, v_uv);
    // Premultiply: the blend state expects rgb already scaled by a.
    vec3 color = base_color.rgb * tex.rgb * (tex.a * base_color.a);
    ALBEDO = color;
    ALPHA = tex.a * base_color.a;
}
```

The cylindrical branch rotates the vertex's local offset around the world up axis by the angle from the object to the camera, which is the shortest path to "face you, but stay upright".

---

## 🔗 Related Chapters

[Sprite-Space UVs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/SpriteSpaceUVs.md) • [Coordinate Spaces](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/CoordinateSpaces.md) • [Parallax Mapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/ParallaxMapping.md)

**Related functions:** [Sine/Cosine](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/SineCosine.md)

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
