/** Wieliczka: what the painter is told about this region (pipeline/src/paint.ts builds the prompt around it). */
import type { Facade, PaintLocal } from "../../pipeline/src/region.ts";

// Wieliczka is drawn procedurally (look: "styled"): nothing of it is painted. This prompt is only for an optional
// painted A/B test of a few windows, like Stuttgart's.
export const LOCAL: PaintLocal = {
  ground: "Streets, squares, parks, fields, rail and streams",
  country: "Poland",
  render: `The layout and every roof shape are exact (real \
pitched, hipped and flat roofs from Poland's national 3D building models) and the roof colours come from the aerial \
photo; the walls' colours and window patterns are stylised hints (grey = asphalt with lane markings, pale = pavement/plaza, \
green = grass/park, beige-yellow = fields, blue = water, brown lines = rail). Tree crowns are rounded deciduous crowns \
(oak, lime, maple, birch) and dark narrow cones (spruce, pine), as in image 4.`,
  treesOf: "Central European",
  treeHint: " (broad rounded deciduous crowns in late-spring green, spruces and pines as narrow dark cones)",
  materials: `Draw believable Wieliczka \
(a small historic salt-mining town near Kraków) materials: plastered houses in white, cream, yellow and pastel tones, \
red and brown clay-tile or sheet-metal pitched roofs, grey sheet and tar roofs, the salt mine's historic shaft houses and \
the medieval castle in plaster and stone, churches with copper or shingle roofs, 1970s–80s blocks of flats, real window \
grids, chimneys, dormers, solar panels where the render shows them.`,
  trees: "trees-stuttgart.png",
};
