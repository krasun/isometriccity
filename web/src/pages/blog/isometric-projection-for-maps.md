---
layout: ../../layouts/Post.astro
title: Isometric projection for real maps
description: Why our isometric city maps tilt 45° and not 30°, how one heading per city shows two façades of every block, and the 20 lines of math behind it.
date: 2026-12-01
author: dmytro-krasun
image: /blog/screenshot-zagreb.jpg
imageAlt: Zagreb's Lower Town on the isometric city map
---

Classic isometric drawing, as in old city-builder games or a hand-drawn isometric city, tilts the view about
35° and turns it 45° to the grid. Our maps use the same idea with two changes made for real cities.

<figure>
  <img src="/blog/screenshot-zagreb.jpg" alt="Isometric city map of Zagreb: Ban Jelačić Square and the cathedral" width="1400" height="875" />
  <figcaption><a href="/zagreb">Zagreb</a>, by Andrej Šimunaj. Facades and roofs get equal space.</figcaption>
</figure>

## 1. Tilt 45°

At 45° below the horizon, a wall and a roof of the same size take the same space on screen. Streets stay
readable between tall buildings, and the image model gets clear facades to paint. Strictly speaking it's a
dimetric view, not a true isometric one. The camera is orthographic, so a building looks the same size
everywhere on the map, which is what makes it tileable.

## 2. One heading per city

Real streets don't follow a 45° grid. Each region has a compass heading, `headingDeg`, chosen to be diagonal
(about 20–45°) to its main street grid, so two façades of every block show:

<figure>
  <img src="/blog/heading.svg" alt="Nine blocks seen along the street grid show one façade each. Seen at 30° to the grid they show two." width="640" height="260" />
  <figcaption>Same blocks, same 45° tilt. Only the heading changes.</figcaption>
</figure>

| City | Heading | Why |
|---|---|---|
| Tel Aviv-Yafo | 340° | diagonal to the grid, sea on the left |
| Stuttgart | 257° | looks into the valley; Königstraße at 45° |
| Wieliczka, Kraków | 330° | north near the top, 30° to the old town's streets |

Once tiles exist, the heading can never change: every tile, painting and link would move.

## The math

Everything is projected in a local East-North-Up frame around the city's central square. Two axes and a
division by 0.25 m per pixel:

```ts
// pipeline/src/camera.ts
const h = rad(headingDeg), p = rad(45);
const fwd   = [Math.sin(h), Math.cos(h), 0];
const right = [Math.cos(h), -Math.sin(h), 0];
const up    = [fwd[0] * Math.sin(p), fwd[1] * Math.sin(p), Math.cos(p)];

function enuToPixel([e, n, u]) {
  return [
     (e * right[0] + n * right[1] + u * right[2]) / 0.25,
    -(e * up[0]    + n * up[1]    + u * up[2])    / 0.25,
  ];
}
```

A flat local frame stays accurate within about 150 km of the origin (buildings lean about 1° at 100 km),
so nearby cities share one map. A city farther away gets its own region and its own camera.

## Drawing an isometric city by hand

The same rules work on paper: pick the angle to the street grid first, keep every vertical line vertical,
keep parallel streets parallel (no vanishing points), and draw walls and roofs at the same scale. Or skip the
drawing and [generate one from OpenStreetMap](/blog/isometric-city-generator).
