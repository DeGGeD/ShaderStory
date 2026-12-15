# Shader Story: A Journey into Shaders and Graphics Programming

![Shader Story: free Unity and Godot shader tutorials and technical art library](https://raw.githubusercontent.com/DeGGeD/ShaderStory/main/Resources/Images/Github/ShaderStory_Github_Splash.jpg)

**Free Unity URP shader tutorials (HLSL, Shader Graph) and Godot shader code, with a technical art library covering lighting models, toon, noise, UV techniques and vertex animation.**

📖 **Read on the website:** [degged.github.io/ShaderStory](https://degged.github.io/ShaderStory/)

> “When love and skill work together, expect a masterpiece.”  
> - *John Ruskin*

**Shader Story** is an open educational resource exploring **real-time graphics**, **shader programming**, and **technical art techniques**.

This is a **side project of [Decompiled Art](https://www.patreon.com/decompiled_art)**, a broader initiative focused on in-depth tutorials, rendering pipelines and graphics programming tools. Shader Story brings those same insights into an **accessible format**, built for **learning**, **reference** and **hands-on experimentation**. The main goal is to inspire and empower developers, artists and technical creators.

---

## Quick Links

- 📘 [About Shader Story](#shader-story-a-journey-into-shaders-and-graphics-programming)
- 🌐 [Website](https://degged.github.io/ShaderStory/)
- 📚 [Library Contents](#library-contents)
  - [Foundations](#foundations)
  - [Textures](#textures)
  - [Common HLSL Functions](#common-hlsl-functions)
  - [Derivatives](#derivatives)
  - [Patterns & Shapes](#patterns--shapes)
  - [Lighting Models](#lighting-models)
  - [Vertex Animation](#vertex-animation)
- ⚙️ [Usage & Requirements](#usage--requirements)
- ❤️ [Support the Project](#support-the-project)
- 🪪 [License](#license)
- 👥 [Credits & Contact](#credits--contact)

---

## Library Contents
> More articles and categories are in development, stay tuned and ⭐ star the repo!
>
> **Engines:** Foundations is engine-agnostic. The other chapters cover **Unity URP (HLSL)** and **Godot 4.x**.

### Foundations
> The engine-agnostic core. Start here: what lives on a mesh, how a frame is rendered, and the surfaces and shadows that make it read.

- [Mesh Data](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Foundations/MeshData.md)
- [The Render Pipeline](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Foundations/RenderPipeline.md)
- [Forward vs Deferred](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Foundations/ForwardDeferred.md)
- [Normal Maps](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Foundations/NormalMaps.md)
- [Shadow Mapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Foundations/ShadowMapping.md)

### Textures
> Where color and detail live: the texture itself, the many places UVs can come from, and the time that sets them moving.

- [Introduction](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Introduction.md)

Basics:
- [Color Data & Sampling](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/ColorData.md)
- [Basic UVs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/BasicUVs.md)
- [Sampling & Tinting](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/SamplingTinting.md)
- [Tiling & Offset](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/TilingOffset.md)
- [Rotating UVs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/UVRotation.md)
- [Filtering & Mipmaps](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/FilteringMipmaps.md)
- [Manual Filtering](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/ManualFiltering.md)
- [Texture Arrays](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/TextureArrays.md)
- [Virtual & Sparse Textures](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/VirtualTextures.md)
- [Normal Map Sampling](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/NormalMapSampling.md)
- [Cubemaps](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/Cubemaps.md)
- [Shadow Map Sampling](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Basics/ShadowMapSampling.md)

Projections:
- [Object-Scaled UVs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/ObjectScaledUVs.md)
- [Tri-Planar UVs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/TriPlanar.md)
- [Polar UVs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/PolarUVs.md)
- [Screen-Space UVs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/ScreenSpaceUVs.md)
- [Sprite-Space UVs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/SpriteSpaceUVs.md)
- [Bulge UVs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/BulgeUVs.md)
- [Billboarding](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/Billboarding.md)
- [Interior Mapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/InteriorMapping.md)
- [Parallax Mapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Projections/ParallaxMapping.md)

Time:
- [UVs & Time](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Time/ScrollingUVs.md)
- [Blending over Time](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Time/TimeBlending.md)
- [Time Overflow](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Time/TimeOverflow.md)
- [Dissolve](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Textures/Time/Dissolve.md)

### Common HLSL functions
- [Abs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Abs.md)
- [Step](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Step.md)
- [Clamp/Saturate](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/ClampSaturate.md)
- [Smoothstep](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Smoothstep.md)
- [Min/Max](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/MinMax.md)
- [Remap](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Remap.md)
- [Frac](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Frac.md)
- [Negate](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Negate.md)
- [Floor/Ceil](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/FloorCeil.md)
- [Exp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Exp.md)
- [Sqrt](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Sqrt.md)
- [Sine/Cosine](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/SineCosine.md)
- [Power](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Power.md)
- [Lerp](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Lerp.md)
- [Dot](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Dot.md)
- [Cross](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Cross.md)
- [Normalize](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Normalize.md)
- [Length](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Length.md)
- [Distance](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Distance.md)
- [Fmod](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/CommonFunctions/Fmod.md)

### Derivatives
- [Harden Normals](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Derivatives/HardenNormals.md)
- [Edge Transition](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Derivatives/EdgeTransition.md)
- [Silhouette](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Derivatives/Silhouette.md)
- [Slope Detect](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Derivatives/SlopeDetect.md)

### Patterns & Shapes
- [Circle](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Circle.md)
- [Line](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Line.md)
- [Square](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Square.md)
- [Stripes](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Stripes.md)
- [Grid](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Grid.md)
- [Checkerboard](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Checkerboard.md)
- [Whirl](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Whirl.md)
- [Ripplewaves](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Ripplewaves.md)
- [Hex Grid](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/HexGrid.md)

Noises:
- Perlin
  - [2D](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Noises/Perlin/2D.md)
  - [3D](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Noises/Perlin/3D.md)
- Simplex
  - [2D](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Noises/Simplex/2D.md)
  - [3D](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Noises/Simplex/3D.md)
- Value
  - [2D](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Noises/Value/2D.md)
  - [3D](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Noises/Value/3D.md)
- Voronoi
  - [2D](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Noises/Voronoi/2D.md)
  - [3D](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Noises/Voronoi/3D.md)
- Worley
  - [2D](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Noises/Worley/2D.md)
  - [3D](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Noises/Worley/3D.md)
- Turbulence
  - [2D](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Noises/Turbulence/2D.md)
  - [3D](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Patterns/Noises/Turbulence/3D.md)

### Lighting Models
- [Lambertian](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/Lambertian.md)
- [Half-Lambertian](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/HalfLambertian.md)
- [Blinn-Phong](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/BlinnPhong.md)
- [Minnaert](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/Minnaert.md)
- [Ambient & Hemi Lights](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/AmbientHemi.md)
- [Matcap](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/Matcap.md)
- [Banded](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/Banded.md)
- [Fresnel](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/Fresnel.md)
- [Image-Based Lighting (IBL)](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/Ibl.md)
- [Halftone](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/Halftone.md)
- [Lookup Tables (LUT)](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/Lut.md)
- [Toon](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/Lighting/Models/Toon.md)

### Vertex Animation
- [Introduction](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Introduction.md)
- [Coordinate Spaces](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/CoordinateSpaces.md)
- [Data Sources](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/DataSources.md)
- [Matrices](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Matrices.md)

Time:
- [Time Wrapping](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Time/TimeWrapping.md)
- [Easing Functions](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Time/EasingFunctions.md)
- [Phase Offset](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Time/PhaseOffset.md)

Masks:
- [Procedural Masks](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Masks/ProceduralMasks.md)
- [Authored Masks](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Masks/AuthoredMasks.md)
- [Runtime Masks](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Masks/RuntimeMasks.md)

Interaction:
- [Gameplay-Driven Motion](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/GameplayDrivenMotion.md)

Motion Patterns:
- [Sine Wave Offset](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Patterns/SineWaveOffset.md)
- [Gerstner Waves](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Patterns/GerstnerWaves.md)
- [Normals Reconstruction](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Patterns/NormalsReconstruction.md)
- [Controlled Irregularity](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Patterns/ControlledIrregularity.md)

Pivot Motion:
- [Single Object Mesh Pivot](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/PivotMotion/SingleObjectMeshPivot.md)
- [Single Object Pivot Data](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/PivotMotion/SingleObjectPivotData.md)
- [Multiple Objects Pivot Bake](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/PivotMotion/MultipleObjectsPivotBake.md)

Shipping & Production:
- [Pass Consistency](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Shipping/PassConsistency.md)
- [Bounds](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Shipping/Bounds.md)
- [Motion Vectors & TAA](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Shipping/MotionVectorsTaa.md)
- [Normals](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Shipping/NormalsShipping.md)
- [LODs](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Shipping/Lods.md)
- [Instancing](https://github.com/DeGGeD/ShaderStory/blob/main/Chapters/VertexAnimation/Shipping/Instancing.md)

---

## Usage & Requirements

Published resources are designed to be used with:

| Engine | Version |
|---|---|
| Unity | 6.0+ with Universal Render Pipeline 17.0+ |
| Godot | 4.x |

---

## Support the Project

Everything in this library is free to read. If you find **Shader Story** helpful or inspiring, you can support it through Patreon, where the **Decompiled Explorer** tier gets the ready-to-run projects and demo scenes for Unity and Godot at each library drop, early access and a vote on the next topic. Tier downloads carry the same **CC BY-NC 4.0** terms as the library: non-commercial use only. A coffee works too:

<br>
<p align="center">
  <a href="https://www.patreon.com/decompiled_art" target="_blank">
    <img src="https://raw.githubusercontent.com/DeGGeD/ShaderStory/main/Resources/Images/Github/ShaderStory_Github_Patreon.jpg" alt="Support Shader Story on Patreon (Decompiled Art)">
  </a>
  <a href="https://www.buymeacoffee.com/shaderstory" target="_blank">
    <img src="https://raw.githubusercontent.com/DeGGeD/ShaderStory/main/Resources/Images/Github/ShaderStory_Github_BuyMeACoffee.png" alt="Support Shader Story on Buy Me a Coffee">
  </a>
</p>

---

## License

Licensed under **Creative Commons Attribution-NonCommercial 4.0 International (CC BY-NC 4.0)**.

This license covers everything in this repository: the articles, the shader code (Unity HLSL/Shader Graph and Godot), the images and GIFs.

You are free to:
- ✅ **Use**, **modify**, and **share** the material for any **non-commercial** purpose.
- ✅ Learn from and study all resources provided.

But:
- ❌ **Commercial use is not allowed**. Under the license, "NonCommercial" means not primarily intended for or directed towards commercial advantage or monetary compensation.
- ✅ **Attribution required**, please link back to this repository and credit the author.
  
[Full License Info](https://creativecommons.org/licenses/by-nc/4.0/)

**Using Shader Story in a commercial project?** Commercial licensing is available, contact [decompiledart@gmail.com](mailto:decompiledart@gmail.com).

---

## Credits & Contact

Created by [Decompiled Art](https://www.patreon.com/decompiled_art)  
For commercial licensing, questions or partnership inquiries: **decompiledart@gmail.com**

---


> **Note:** This repository does not accept pull requests.


