/** Wieliczka: camera shots of the social clips (pipeline/src/film.ts: `--city <slug>`, or `--film <name>`). */
import type { Film } from "../../pipeline/src/region.ts";

export const FILMS: Record<string, Film> = {
  // the README clip (--city wieliczka --seconds 12): the Rynek, the castle, the mine's shafts, the graduation tower, the town
  wieliczka: { settle: true, moveZoomOut: 0.4, shots: [
    { at: [49.9821, 20.0603], scale: 0.85, hold: 1.4, note: "Rynek Górny: pigeons on the square, Szyb Regis behind it" },
    { at: [49.9840, 20.0589], scale: 0.85, hold: 1.2, note: "the salt works castle (Zamek Żupny) and its tower" },
    { at: [49.9836, 20.0550], scale: 0.7, hold: 1.3, note: "Szyb Daniłowicza, the mine's entrance, coaches in their parks" },
    { at: [49.98445, 20.0521], scale: 0.7, hold: 1.2, note: "the graduation tower (tężnia) and its lookout" },
    { at: [49.9825, 20.0585], scale: 0.12, hold: 2.4, out: 0, title: true, note: "the town on its hills (title)" },
  ] },
  // the README clip (--city krakow --seconds 12): Rynek Główny, the Barbican, Kazimierz, the Vistula, the Old Town
  krakow: { settle: true, moveZoomOut: 0.4, groundH: 248, shots: [ // the Old Town ~208 m a.s.l. + geoid
    { at: [50.0611, 19.9363], scale: 0.8, hold: 1.4, note: "Rynek Główny: the Cloth Hall, the Town Hall Tower, pigeons, dorożki on their round" },
    { at: [50.0655, 19.9417], scale: 0.8, hold: 1.2, note: "the Planty by the Barbican" },
    { at: [50.0515, 19.9446], scale: 0.7, hold: 1.2, note: "Kazimierz: Plac Nowy and its trams" },
    { at: [50.0471, 19.9467], scale: 0.6, hold: 1.4, note: "the Vistula: the Bernatek footbridge to Podgórze" },
    { at: [50.0585, 19.9365], scale: 0.12, hold: 2.4, out: 0, title: true, note: "the Old Town in its Planty ring, the Vistula (title)" },
  ] },
};
