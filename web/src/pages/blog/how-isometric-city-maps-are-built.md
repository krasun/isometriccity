---
layout: ../../layouts/Post.astro
title: How we build an isometric city map from open data
description: From OpenStreetMap and city 3D models to a zoomable isometric city map, in six steps, all in TypeScript.
date: 2026-12-01
author: dmytro-krasun
image: /blog/screenshot-stuttgart.jpg
imageAlt: Stuttgart's Schlossplatz on the isometric city map
---

IsometricCity.com shows real cities as one big isometric illustration you can pan and zoom. Every building,
street and tree is where it really is, because all of it comes from open data. This is the whole pipeline,
step by step.

<figure>
  <img src="/blog/screenshot-stuttgart.jpg" alt="Isometric city map of Stuttgart: Schlossplatz, Neues Schloss and Königsbau" width="1400" height="875" />
  <figcaption><a href="/stuttgart">Stuttgart</a>, Schlossplatz. Built by Lukas Hermann from LGL Baden-Württemberg data.</figcaption>
</figure>

## 1. Fetch open data

Each city has its own sources. We only use ones whose licences allow publishing a derived map:

| City | Buildings | Trees | Terrain |
|---|---|---|---|
| Tel Aviv-Yafo | municipal GIS footprints with surveyed heights | municipal canopy layer | Copernicus GLO-30 |
| Stuttgart | LGL LoD2 (real roof shapes) | LGL nDOM1 surface model | LGL DGM1, 1 m |
| Zagreb | City of Zagreb ZG3D LoD2 | OSM | Copernicus |
| Kraków, Wieliczka | GUGiK LoD2 and BDOT10k | GUGiK NMPT | GUGiK NMT |
| anywhere else | OpenStreetMap `height` / `building:levels` | OSM land cover | Copernicus |

Streets, parks, water, rail and borders always come from OpenStreetMap.

## 2. Build the ground and the scene

`ground` turns the terrain and OSM surfaces into a height grid with streets at their real widths. `scene`
turns buildings into meshes (LoD2 roofs where the city has them, gabled or hipped roofs guessed from OSM
tags where it doesn't) and turns trees into crowns, each in a local East-North-Up frame.

## 3. Render through one camera

Three.js renders the scene in headless Chromium through a single orthographic camera per region: tilted 45°,
0.25 m per pixel, in 1024 px tiles. Each tile also gets a height pass, used later to keep the painting honest.
([Why 45° and not 30°?](/blog/isometric-projection-for-maps))

<figure>
  <img src="/blog/render-height-painted.jpg" alt="The same Tel Aviv tile three times: 3D render, height pass, AI painting" width="1276" height="420" />
  <figcaption>One Tel Aviv tile: the render, its height pass, and the painting made from both.<br /><span class="credit">© OpenStreetMap contributors · Tel Aviv-Yafo Municipality · Copernicus DEM © DLR, Airbus DS · Painted with AI</span></figcaption>
</figure>

## 4. Style it or paint it

Some cities, like Stuttgart and Kraków, use the render itself as the map: ink outlines, paper grain,
facade materials. Others, like Tel Aviv-Yafo and Zagreb, are repainted window by window with an image model.
[How the painting works](/blog/painting-a-city-with-ai).

## 5. Export tiles

`export` builds an AVIF tile pyramid and uploads it to Cloudflare R2 with content-hashed names, so browsers
cache every tile for a year. It only re-encodes the tiles whose source changed.

## 6. Show it

The site is Astro with OpenSeadragon for deep zoom. Cars, trams, planes and pigeons are simulated in the
browser on top of the tiles, using the same OSM road network.

```sh
npm run fetch  -- schlossplatz
npm run ground -- schlossplatz
npm run scene  -- schlossplatz
npm run render -- schlossplatz -j 2
npm run export -- schlossplatz
npm run dev
```

A 1 km test patch takes about 15 minutes. A whole city runs overnight. The code is
[on GitHub](https://github.com/krasun/isometricworld). To run it for your own city, see
[Make your own isometric city map](/blog/isometric-city-generator).
