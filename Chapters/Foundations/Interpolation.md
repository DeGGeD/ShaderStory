# Shader Story

## Foundations: Rasterization and Interpolation

> A triangle is three corners. A screen is a grid of pixels. Between the vertex stage and the fragment stage, the GPU decides which pixels those corners cover, and blends the corner values into one per-pixel answer. This page follows a single pixel through that journey: coverage, barycentric coordinates, perspective correction, and why an interpolated normal needs a renormalize.

```hlsl
// The two stages you write. Everything between them is fixed.
Varyings Vert(Attributes IN);        // runs once per vertex, you choose what to carry
half4 Frag(Varyings IN) : SV_Target; // runs once per pixel, receives the blended result
```


### Coverage: which pixels belong to the triangle

The screen is a grid of pixel centers, and the rasterizer's first job is to decide which of them fall inside the triangle. It walks the triangle's span on the screen and tests each pixel center against the three edges. A center inside all three becomes a fragment candidate; a center outside is discarded before any of your code runs. Every attribute you pass gets this treatment: one blended value per covered pixel, built from the three corners, whether it is a position, a normal, a tangent, a UV, or a color.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Foundations/Rasterization/DA_Foundations_Rasterization_Figure_01.gif" alt="Shader Story: Foundations - Rasterization" title="Shader Story: Foundations - Rasterization">
</p>
<p align="center"><em>Coverage and blend: each pixel center is tested against the triangle, and the corner values are mixed by their barycentric weights.</em></p>


### Barycentric coordinates: the blend recipe

Once a pixel is covered, the GPU needs one number per corner: how much of this pixel belongs to each vertex. These numbers are the **barycentric coordinates** of the pixel center, the three sub-triangle areas opposite each corner, normalized so they sum to one. They are linear in screen position, which is the whole trick: slide the pixel one step and the weights change by a fixed step, so a value that varies linearly between the corners stays linear across the surface, and the gradient you see is the one you wrote.

The same three weights, applied to the corner values, produce the value the fragment stage receives. Nothing about this depends on the attribute: a UV, a normal, and a vertex color are blended by exactly the same mechanism, which is why the rasterizer can treat them as interchangeable bags of numbers.


### Why plain blending breaks: perspective

There is one subtlety hidden in that sentence, and it is the reason the GPU does not blend in screen space directly. The weights above are linear in *screen* position, but the triangle's rows are not uniform in *world* position. On a surface tilted away from the camera, equal world steps map to shrinking screen steps: the far half of a quad covers more screen rows than the near half. A value that is linear in screen space is therefore **not** linear in world space, and sampling with it smears: checkerboards slide on rotated planes, and a texture animated by scrolling UVs appears to swim.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Foundations/Rasterization/DA_Foundations_Rasterization_Figure_02.gif" alt="Shader Story: Foundations - Rasterization" title="Shader Story: Foundations - Rasterization">
</p>
<p align="center"><em>The same checkerboard, two ways: left, screen-space weights; right, perspective-correct weights. The left panel shears as the quad tilts; the right keeps its squares.</em></p>


### The fix: interpolate by one over w

The hardware never blends the raw value linearly in screen space. It blends the value *divided by* the vertex's clip-space w, and the w itself, both linearly in screen space, then divides the results at the end. Because w encodes depth, dividing by it cancels the perspective compression, and the value that reaches your fragment stage is linear in world space. This is why the same shader code samples correctly on a quad facing the camera and on one tilted to a sliver: the correction happens in fixed-function hardware, before your fragment stage runs, and you never see the w.

What you see instead is the consequence: `IN.uv` in your fragment shader is a world-space linear coordinate, and the texture stays locked to the surface as it moves.


### What interpolation does to vectors: the shrinking normal

The blend is linear in the values it carries, and that has a geometric consequence for anything with a direction. A normal is a unit vector, but a linear blend of two unit vectors is shorter than one: lerp between two normals of length one gives a vector of length somewhere between their dot product and one, reaching its minimum exactly halfway between them. On a sphere built from flat triangles, the interpolated normal at the center of a triangle is therefore shorter than the corner normals, and the lighting computed with it is subtly wrong. The error grows on large triangles, where the mismatch is greatest.

<p align="center">
<img src="https://github.com/DeGGeD/ShaderStory/blob/main/Resources/Images/Chapters/Foundations/Rasterization/DA_Foundations_Rasterization_Figure_03.gif" alt="Shader Story: Foundations - Rasterization" title="Shader Story: Foundations - Rasterization">
</p>
<p align="center"><em>Red: the lerp of two corner normals, shorter than both. Green: the same vector renormalized, length one.</em></p>

The fix is one instruction in the fragment stage, and that is why nearly every shader in this library opens with it:

```hlsl
// Interpolation shortens the normal; one normalize() puts it back on the
// unit sphere, where the lighting math expects it to be.
half3 n = normalize(IN.normalWS);
```

Renormalizing restores the length the author intended, at a cost of one normalize per pixel, and it is the difference between a sphere that reads as round and one that reads as slightly deflated at its silhouette.


### Where this leaves you

You choose what each corner carries; the hardware chooses what each pixel receives. You cannot ask the rasterizer to blend one corner's value across the whole triangle, and you cannot make it sample in world space directly. What you can do, and what every chapter in this library builds on, is pick the per-vertex values well, and correct in the fragment stage for the things interpolation gets wrong: length, and the perspective that stretched your coordinates in the first place.


## 🔗 Related Chapters

Keep reading the Foundations: [Mesh Data](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Foundations/MeshData.md) covers what a vertex carries, [The Render Pipeline](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Foundations/RenderPipeline.md) shows where the blending happens, and [Normal Maps](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Foundations/NormalMaps.md) puts interpolated vectors to work.

The math behind it lives in [Lerp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Lerp.md) and [Normalize](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Normalize.md), and each of these functions gets a full reference page.

<div class="ss-support">
  <p class="ss-support__title">Support Shader Story</p>
  <p class="ss-support__text">If this article helped you, support the project on Patreon: the <strong>Decompiled Explorer</strong> tier gets the ready-to-run projects and demo scenes for Unity and Godot at each library drop, early access and a vote on the next topic. A coffee works too.</p>
  <p class="ss-support__actions">
    <a class="ss-btn" href="https://www.patreon.com/decompiled_art" target="_blank" rel="noopener">Support on Patreon</a>
    <a class="ss-btn" href="https://www.buymeacoffee.com/shaderstory" target="_blank" rel="noopener">Buy me a Coffee</a>
  </p>
  <p class="ss-support__note">Your support helps keep this library open and free for everyone.</p>
</div>
