/**
 * What a data source is: where a region's buildings, trees and terrain come from beyond OSM (Region `sources`; unset:
 * "osm"). One descriptor per source in sources/<id>.ts, written with defineSource: what it provides, as capabilities the
 * shared steps ask for, and its credit in the render manifest. Pure data, imports nothing (sources.ts is the registry).
 */
export interface Source {
  id: string;
  /** Its line in the render manifest's `attributions` (the wording its licence asks for). null: OSM and the terrain only. */
  attribution: string | null;
  /**
   * The buildings are this source's LoD2 meshes and the tree crowns come from its surface model or tree inventory:
   * OSM is asked for neither buildings nor crowns, only for looks (colours, materials, landmarks) on top.
   */
  lod2: boolean;
  /** Drawn in the styled look whatever the region's `look` is: the input a painter repaints (Zagreb). */
  styled: boolean;
  /**
   * OSM fills in (styled regions): the buildings the source lacks (every one, without a 3D source) become meshes
   * with roofs, and trees and crowns come from OSM, named by species.
   */
  osmFill: boolean;
  /**
   * A German state survey's open data, the same products on the same grid (UTM32, NHN): DGM1 terrain and LoD2 buildings
   * as AdV CityGML. The name of its reader module (pipeline/src/<name>.ts: rasterSampler, lod2Files; survey.ts loads
   * it). null: none.
   */
  survey: string | null;
  /** 1 m bare-earth terrain (DGM1, GUGiK NMT): a finer grid, no filtering, rivers at their surveyed level. */
  dgm: boolean;
  /** Fetch OSM fountains: their sculptures read as tree crowns in a surface model. */
  fountains: boolean;
  /** Has the data these preset features need (styles.ts): an orthophoto to find lawns, a low surface model for
   *  bushes, property lines for house gardens, declared farm fields for crops. */
  lawns: boolean; bushes: boolean; gardens: boolean; crops: boolean;
}

const NONE: Omit<Source, "id"> = {
  attribution: null, lod2: false, styled: false, osmFill: false, survey: null, dgm: false, fountains: false,
  lawns: false, bushes: false, gardens: false, crops: false,
};
/** A source: nothing but OSM and Copernicus, plus what the descriptor lists. */
export const defineSource = (s: Partial<Source> & { id: string }): Source => ({ ...NONE, ...s });
