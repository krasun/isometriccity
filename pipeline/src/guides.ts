/**
 * A region's guide (places.ts `effects.guide`; web/src/scripts/guide.ts): a side list of its landmarks and its
 * neighbourhoods as they are today, each with a card (a line about it, a credited Wikimedia Commons photo) that flies
 * the map there. Texts in every language of `langs`. A region's guide is the default export of
 * `regions/<id>/guide.ts`, loaded by the viewer only where `effects.guide` is on (web/src/scripts/map.ts).
 */

export type Text = Record<string, string>;
/** A Wikimedia Commons photo, shown with its author and licence and linked to its page. */
export interface Photo { url: string; page: string; credit: string; license: string }
export interface GuideItem {
  id: string;
  name: Text;
  kind: Text;
  /** category ids (Guide.categories) */
  cat: string[];
  lat: number;
  lon: number;
  /** ground above sea level (m): where the pin stands */
  msl: number;
  /** how wide the view opens on it (m) */
  widthM: number;
  text?: Text;
  photo?: Photo;
  /** Wikipedia article */
  url?: Text;
}
export interface Guide {
  langs: string[];
  categories: Array<{ id: string; name: Text }>;
  landmarks: GuideItem[];
  /** neighbourhoods and localities: the list's second tab */
  quarters: GuideItem[];
}

/** Commons photo: `path` is the upload path (a/ab/File.jpg), shown as a 960 px thumbnail unless `thumb` is false. */
export function commons(path: string, credit: string, license: string, thumb = true): Photo {
  const file = decodeURIComponent(path.split("/").pop()!);
  return {
    url: thumb ? `https://upload.wikimedia.org/wikipedia/commons/thumb/${path}/960px-${path.split("/").pop()}` : `https://upload.wikimedia.org/wikipedia/commons/${path}`,
    page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, "_"))}`, credit, license,
  };
}
