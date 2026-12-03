/** Stuttgart: what the painter is told about this region (pipeline/src/paint.ts builds the prompt around it). */
import type { Facade, PaintLocal } from "../../pipeline/src/region.ts";

export const LOCAL: PaintLocal = {
  ground: "Streets, squares, parks, vineyards, rail yards, airport aprons and the river",
  country: "Germany",
  render: `The layout and every roof shape are exact (real \
pitched, hipped and flat roofs from the city's 3D building data); the colours and window patterns are stylised hints \
(grey = asphalt with lane markings, pale = pavement/plaza, green = grass/park, olive with fine stripes = vineyard, \
blue = water, brown lines = rail, terracotta = bike path). Tree crowns are colour-coded by species (see image 4): \
yellow-green = plane tree, lime or maple, dark green = horse chestnut, oak or beech, pale yellow-green small = birch, \
pink = ornamental cherry in bloom, dark blue-green narrow = spruce.`,
  treesOf: "Stuttgart",
  treeHint: " (broad rounded deciduous crowns in late-spring green, spruces as narrow dark cones)",
  materials: `Draw believable Stuttgart \
materials: yellow-beige and red sandstone (Schlossplatz palaces, churches, public buildings), pale plaster \
Gründerzeit and post-war blocks, red and brown clay-tile pitched roofs, grey slate, green copper on churches and \
palaces, glass and concrete offices, dormers, chimneys, real window grids, solar panels where the render shows them. \
Tall towers stay tall.`,
  trees: "trees-stuttgart.png",
};

/**
 * Facades the render can't know (no OSM colour/material, invisible from above): named in the prompt when the
 * building's footprint centre (OSM) falls inside the window.
 */
export const FACADES: Facade[] = [
  {
    name: "Stadtbibliothek am Mailänder Platz", lat: 48.79016, lon: 9.18312,
    facade: "a plain cube; all four facades are pale grey-white concrete with a strict grid of identical small square \
glass-block windows, no balconies, no colour",
  },
];
