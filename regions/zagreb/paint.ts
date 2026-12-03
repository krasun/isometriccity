/** Zagreb: what the painter is told about this region (pipeline/src/paint.ts builds the prompt around it). */
import type { Facade, PaintLocal } from "../../pipeline/src/region.ts";

export const LOCAL: PaintLocal = {
  ground: "Streets, squares, the market, parks and tram tracks",
  country: "Croatia",
  render: `The layout and every roof shape are exact (real \
pitched, hipped and flat roofs from the city's 3D building data); the colours and window patterns are a stylised draft \
of the real ones (ochre, yellow, cream and pastel plaster, red-brown tile, green copper). Grey = asphalt, pale = \
pavement/plaza, green = grass/park, brown lines = tram tracks, the rows of red discs = the red market umbrellas of Dolac. \
Tree crowns are round deciduous crowns.`,
  treesOf: "Zagreb",
  treeHint: " (broad rounded deciduous crowns: plane trees, horse chestnuts, limes, in summer green)",
  materials: `Draw believable Zagreb \
materials: Austro-Hungarian blocks in ochre, Maria-Theresa yellow, cream, salmon and pastel plaster with cornices and \
tall windows, red and brown clay-tile roofs with dormers and chimneys, green copper on churches and public buildings. \
Keep every building's colour from image 1, and draw a church, tower or market only where image 1 shows one. Woods, \
parks, fields and water stay exactly that: never add buildings, streets or squares where image 1 shows trees, grass or \
water. Tall towers stay tall. Draw no trains, trams or buses anywhere (they are animated on top of the map): leave rail \
and tram tracks empty.`,
  trees: "trees-stuttgart.png",
  inventionChecks: true,
};
