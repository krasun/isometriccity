/** Munich: what the painter is told about this region (pipeline/src/paint.ts builds the prompt around it). */
import type { Facade, PaintLocal } from "../../pipeline/src/region.ts";

// Munich is drawn procedurally (look: "styled"); the Oktoberfest and the old town are landmark.ts overviews laid on it
// (pipeline/landmarks/README.md). This prompt paints windows instead (e.g. over such a guide, --guide) if wanted.
export const LOCAL: PaintLocal = {
  ground: "Streets, squares, parks, the Isar and rail yards",
  country: "Germany",
  render: `The layout and every roof shape are exact (real \
pitched, hipped and flat roofs from Bavaria's 3D building data); the colours and window patterns are stylised hints \
(grey = asphalt with lane markings, pale = pavement/plaza, green = grass/park, blue = water, brown lines = rail, \
terracotta = bike path). Tree crowns are rounded deciduous crowns (lime, maple, plane, horse chestnut, beech), \
pink = ornamental cherry in bloom, dark narrow cones = spruce.`,
  treesOf: "Munich",
  treeHint: " (broad rounded deciduous crowns in late-spring green, spruces as narrow dark cones)",
  materials: `Draw believable Munich \
materials: pale plaster Gründerzeit and post-war blocks in cream, ochre and pastel tones, red and brown clay-tile \
pitched roofs, grey sheet and slate, green copper on churches and palaces, brick of the Frauenkirche, glass and \
concrete offices, dormers, chimneys, real window grids, solar panels where the render shows them. Tall towers stay tall.`,
  trees: "trees-stuttgart.png",
};

/**
 * Facades the render can't know (no OSM colour/material, invisible from above): named in the prompt when the
 * building's footprint centre (OSM) falls inside the window.
 */
export const FACADES: Facade[] = [
  {
    name: "Neues Rathaus on Marienplatz", lat: 48.13753, lon: 11.57584,
    facade: "a neo-Gothic town hall of dark grey-brown limestone and brick, NOT glass: pointed-arch windows with \
stone tracery, rows of small spires, pinnacles and statues along the eaves, oriels, a tall richly carved tower on the \
square, steep dark grey slate roofs with green copper details",
  },
  {
    name: "Frauenkirche", lat: 48.13864, lon: 11.57327,
    facade: "a huge late-Gothic church of plain red-brown brick with tall narrow pointed windows, one steep red-brown \
tile roof over the whole nave, and two tall square brick towers at the west end, each topped by a green copper \
onion-shaped dome",
  },
];
