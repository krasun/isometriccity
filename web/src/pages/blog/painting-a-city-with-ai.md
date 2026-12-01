---
layout: ../../layouts/Post.astro
title: Painting a city with AI, 1024 pixels at a time
description: How a 3D render of Tel Aviv became an isometric city illustration. Overlapping windows, an image model, geometry checks and seam cuts.
date: 2026-12-01
author: dmytro-krasun
image: /blog/render-vs-painted.jpg
imageAlt: A Tel Aviv tile as a 3D render and as an AI painting
---

An image model can paint a nice isometric city illustration, but it makes up its own city. We wanted the
real one: every building where it stands, every street where it runs. So the model never draws a city from
scratch. It repaints our 3D render, one 1024 px window at a time, and the code checks every result.

<figure>
  <img src="/blog/render-vs-painted.jpg" alt="Left: plain 3D render of a Tel Aviv block. Right: the same block painted as an isometric illustration" width="1288" height="640" />
  <figcaption>Tel Aviv-Yafo: the render (left) and the painted window (right). Same buildings, same streets.<br /><span class="credit">© OpenStreetMap contributors · Tel Aviv-Yafo Municipality · Copernicus DEM © DLR, Airbus DS · Painted with AI</span></figcaption>
</figure>

## What the model gets

Each window gets four images and a prompt:

1. **the render**: the geometry, from open data
2. **the height pass**: the same view in shades of grey, brighter means taller. It marks exactly where each building ends.
3. **a style reference**: one painting that sets the house style for every city
4. **a tree sheet**: the local species, drawn in that style

The prompt calls it "a tracing job": keep every footprint, roof outline and street; don't add, remove or
move anything.

## Overlapping windows

Windows are 1024 px on a grid with a stride of 896 px, so neighbours share a 128 px strip. When a window is
painted, the strips its neighbours already painted are pasted into its input, and the model continues them.

<figure>
  <img src="/blog/paint-windows.jpg" alt="Painted Tel Aviv with the overlapping 1024 px paint windows outlined in yellow and red" width="1200" height="1200" />
  <figcaption>The window grid over painted Tel Aviv. Each square is one model call.<br /><span class="credit">© OpenStreetMap contributors · Tel Aviv-Yafo Municipality · Copernicus DEM © DLR, Airbus DS · Painted with AI</span></figcaption>
</figure>

## Checking every window

Models drift: the image shifts a few pixels, or comes back slightly scaled. Each result is compared with
the render by correlating their edge maps over a range of shifts and scales:

```ts
// simplified from paint.ts: undo drift, or reject the painting
const r = await register("input.png", "out.png");
if (r.score < 0.45) repaint();               // doesn't follow the render
else if (r.score > r.identity + 0.01) warp(r); // shifted or scaled: move it back
```

A window is also repainted if it has black bands, or (in Zagreb) roofs or detail that the render doesn't
have. After three failed attempts it stays unpainted, and the render shows there instead.

## Assembly

Two neighbouring paintings never agree exactly on colour. Every window gets one RGB offset so that it
matches its neighbours. Then a seam runs through each overlap along the path where the two paintings differ
least, so no building is ever shown twice. Where no window has painted, the tiles fade into the plain render.

## Scale

Tel Aviv-Yafo is about 1,200 windows, painted with OpenAI's image model through the Codex CLI. Zagreb was
painted through fal.ai. A whole city takes many hours, so it runs in the background and is re-exported as it
goes.

See the result at [Tel Aviv-Yafo](/tel-aviv-yafo) and [Zagreb](/zagreb). The code is in
[`pipeline/src/paint.ts`](https://github.com/krasun/isometricworld/blob/main/pipeline/src/paint.ts).
