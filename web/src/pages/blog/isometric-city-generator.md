---
layout: ../../layouts/Post.astro
title: Make your own isometric city map from OpenStreetMap
description: The IsometricCity.com pipeline works as an isometric city generator for any place OpenStreetMap covers. Two entries in a config file and five commands.
date: 2026-12-01
author: dmytro-krasun
image: /blog/screenshot-krakow.jpg
imageAlt: Kraków's old town on the isometric city map
---

The pipeline behind [IsometricCity.com](/) isn't tied to the cities on the site. Give it a place and a camera
and it generates an isometric city map from OpenStreetMap and Copernicus terrain. No API keys, no painting
required. Ján Turský built [Bratislava](https://bratislava.jantursky.com/) this way from OSM alone.

<figure>
  <img src="/blog/screenshot-krakow.jpg" alt="Isometric city map of Kraków's old town, Rynek Główny" width="1400" height="875" />
  <figcaption><a href="/krakow">Kraków</a>, by Piotr Kulpiński. Styled from the render, no AI painting.</figcaption>
</figure>

## 1. Get the code

You need Node 24+ and Chrome or Chromium.

```sh
git clone https://github.com/krasun/isometricworld
cd isometricworld && npm install
```

## 2. Add a region

A region is one flat map with one camera. Add it to `pipeline/src/places.ts`:

```ts
lisbon: {
  title: "Lisbon",
  origin: { lat: 38.7075, lon: -9.1365, h: 0 }, // the central square
  headingDeg: 340,       // camera direction: diagonal to the main street grid
  country: "Portugal",
  municipalities: ["Lisboa"],
  credits: ["Map data © OpenStreetMap contributors", "Terrain: Copernicus DEM © DLR, Airbus DS"],
  geoidM: 55,            // geoid height at the origin (EGM2008)
  groundH: 105,          // typical ground level + geoid
  look: "styled",        // buildings from OSM footprints, drawn with roofs and outlines
},
```

Then add the city (what `/lisbon` opens) and a small test area of about 1 km:

```ts
// places.ts, CITIES
lisbon: { title: "Lisbon", region: "lisbon", center: [38.7075, -9.1365], widthM: 2000 },
// areas.ts, AREAS
baixa: { title: "Baixa", region: "lisbon", bbox: [38.705, -9.142, 38.714, -9.131] },
```

The numbers above are an example. Look up the real geoid and ground height for your origin.
[Isometric projection for real maps](/blog/isometric-projection-for-maps) explains how to choose `headingDeg`.

## 3. Generate

```sh
npm run fetch  -- baixa      # OSM buildings, streets, trees; Copernicus terrain
npm run ground -- baixa
npm run scene  -- baixa      # meshes with gabled/hipped roofs from OSM tags
npm run render -- baixa -j 2
npm run export -- baixa
npm run dev                  # open http://localhost:<port>/lisbon
```

## 4. Make it better

- **Better buildings:** look for an open LoD2 model of your city. Real roofs beat guessed ones.
- **Better trees:** a city tree inventory or canopy model.
- **Painting** (optional): repaint the render with an image model. [See how](/blog/painting-a-city-with-ai).
- **Life:** trams with the operator's liveries, an airport's runway, pigeons on the main square.

The full checklist for a new city (data research, licences, credits) is in
[AGENTS.md](https://github.com/krasun/isometricworld/blob/main/AGENTS.md). Open a pull request and your city
can join the [others](/authors).
