/**
 * A region's guide (places.ts `effects.guide`, data in regions/<id>/guide.ts, types in pipeline/src/guides.ts): a side panel listing its landmarks
 * (filtered by category or by name) and its neighbourhoods, in the guide's languages. Picking one opens its card (a
 * line about it, a credited Commons photo) and flies the map there; pins mark them on the map while the panel is
 * open, and a click on a pin picks it. "G" opens and closes the panel; ?lm=<id> opens on one.
 */
import type { Guide as GuideData, GuideItem } from "../../../pipeline/src/guides.ts";

export interface GuideHost {
  /** fly the view to global art px, `widthM` metres across, and mark the spot with its name */
  go(x: number, y: number, widthM: number, label: string): void;
  /** global art px of a point at `msl` metres above sea level */
  project(lat: number, lon: number, msl: number): [number, number];
}

const CSS = `
#guide-toggle { order: 1; }
#guide { position: fixed; z-index: 11; top: calc(12px + env(safe-area-inset-top, 0px)); right: calc(64px + env(safe-area-inset-right, 0px));
  width: 330px; max-height: calc(100svh - 70px); display: none; flex-direction: column; overflow: hidden; border-radius: 14px;
  background: rgba(255,255,255,0.97); box-shadow: 0 4px 16px rgba(0,0,0,0.25); color: #1f2a37; font: 500 14px/1.35 ui-sans-serif, system-ui, sans-serif; }
#guide.open { display: flex; }
#guide header { display: flex; align-items: center; gap: 4px; padding: 8px 8px 0; }
#guide .tab, #guide .lang { border: 0; background: none; font: inherit; color: #6b7280; padding: 6px 10px; border-radius: 8px; cursor: pointer; }
#guide .tab[aria-selected="true"] { color: #1f2a37; background: #eef1f5; }
#guide .langs { margin-left: auto; display: flex; }
#guide .lang { padding: 6px 6px; font-size: 12px; text-transform: uppercase; }
#guide .lang[aria-pressed="true"] { color: #1f2a37; font-weight: 700; }
#guide .tools { padding: 8px; display: flex; flex-direction: column; gap: 6px; }
#guide input { box-sizing: border-box; width: 100%; height: 34px; padding: 0 10px; border: 1px solid #dfe3e8; border-radius: 17px; font: inherit; outline: none; background: #fff; color: #1f2a37; }
#guide .chips { display: flex; flex-wrap: wrap; gap: 4px; }
#guide .chip { border: 1px solid #dfe3e8; background: #fff; border-radius: 12px; padding: 2px 9px; font: inherit; font-size: 12px; color: #4b5563; cursor: pointer; }
#guide .chip[aria-pressed="true"] { background: #1f2a37; border-color: #1f2a37; color: #fff; }
#guide ul { list-style: none; margin: 0; padding: 0 4px 6px; overflow-y: auto; flex: 1 1 auto; }
#guide li { padding: 7px 10px; border-radius: 8px; cursor: pointer; display: flex; justify-content: space-between; gap: 10px; }
#guide li span:last-child { color: #8a8f97; font-size: 12px; white-space: nowrap; }
#guide li:hover, #guide li[aria-selected="true"] { background: #eef1f5; }
#guide .empty { padding: 10px; color: #8a8f97; }
#guide .card { border-top: 1px solid #eef1f5; padding: 10px; overflow-y: auto; flex: 0 1 auto; max-height: 55%; }
#guide .card:empty { display: none; }
#guide .card h3 { margin: 0 0 2px; font-size: 16px; }
#guide .card .kind { color: #6b7280; font-size: 12px; margin-bottom: 6px; }
#guide .card img { width: 100%; aspect-ratio: 3 / 2; object-fit: cover; border-radius: 8px; background: #eef1f5; display: block; }
#guide .card .credit { font-size: 11px; color: #8a8f97; margin: 3px 0 6px; }
#guide .card .credit a, #guide .card .more { color: #0b63c5; text-decoration: none; }
#guide .card p { margin: 0 0 8px; }
#guide .card .actions { display: flex; gap: 12px; align-items: center; }
#guide .card button { border: 0; border-radius: 16px; padding: 6px 14px; background: #1f2a37; color: #fff; font: inherit; cursor: pointer; }
@media (max-width: 640px) { #guide { left: calc(12px + env(safe-area-inset-left, 0px)); width: auto; max-height: 55svh; top: auto; bottom: calc(40px + env(safe-area-inset-bottom, 0px)); } }
body.video #guide { display: none; }
`;

const WORDS: Record<string, Record<string, string>> = {
  en: { landmarks: "Landmarks", quarters: "Neighbourhoods", search: "Filter by name", none: "Nothing matches", go: "Go there", more: "Wikipedia", photo: "Photo", guide: "Guide" },
  it: { landmarks: "Luoghi", quarters: "Quartieri", search: "Filtra per nome", none: "Nessun risultato", go: "Vai", more: "Wikipedia", photo: "Foto", guide: "Guida" },
};
const ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>`;
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export class Guide {
  private toggle: HTMLButtonElement;
  private panel: HTMLElement;
  private tab: "landmarks" | "quarters" = "landmarks";
  private lang: string;
  private cat = "";
  private filter = "";
  private selected: GuideItem | null = null;
  private since = 0;
  private at = new Map<string, [number, number]>();

  constructor(private data: GuideData, private host: GuideHost) {
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    const saved = store.get("guide-lang"), browser = navigator.language.slice(0, 2);
    this.lang = saved && data.langs.includes(saved) ? saved : data.langs.includes(browser) ? browser : data.langs[0];
    for (const it of [...data.landmarks, ...data.quarters]) this.at.set(it.id, host.project(it.lat, it.lon, it.msl));
    this.toggle = document.createElement("button");
    this.toggle.id = "guide-toggle";
    this.toggle.type = "button";
    this.toggle.innerHTML = ICON;
    this.toggle.setAttribute("aria-controls", "guide");
    this.toggle.setAttribute("aria-pressed", "false");
    this.toggle.title = this.toggle.ariaLabel = `${WORDS[this.lang].guide} (G)`;
    this.panel = document.createElement("aside");
    this.panel.id = "guide";
    (document.getElementById("corner-buttons") ?? document.body).appendChild(this.toggle);
    document.body.appendChild(this.panel);
    this.toggle.addEventListener("click", () => this.open(!this.isOpen));
    window.addEventListener("keydown", (e) => {
      if ((e.target as HTMLElement)?.closest?.("input, textarea") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() === "g") this.open(!this.isOpen);
      else if (e.key === "Escape" && this.isOpen) { if (this.selected) this.pick(null); else this.open(false); }
    });
    this.render();
    const lm = new URLSearchParams(location.search).get("lm"), first = lm && this.item(lm);
    if (first) setTimeout(() => this.pick(first, true), 400);
  }

  get isOpen() { return this.panel.classList.contains("open"); }

  open(on: boolean) {
    this.panel.classList.toggle("open", on);
    this.toggle.setAttribute("aria-pressed", String(on));
  }

  private item(id: string) { return [...this.data.landmarks, ...this.data.quarters].find((i) => i.id === id) ?? null; }
  private t(text: Record<string, string> | undefined) { return text?.[this.lang] ?? text?.[this.data.langs[0]] ?? ""; }
  private list() {
    const items = this.tab === "landmarks" ? this.data.landmarks.filter((i) => !this.cat || i.cat.includes(this.cat)) : this.data.quarters;
    const q = fold(this.filter.trim());
    return q ? items.filter((i) => fold(`${this.t(i.name)} ${this.t(i.kind)}`).includes(q)) : items;
  }

  /** select an item (null: none), open its card and fly there */
  pick(item: GuideItem | null, fly = true) {
    this.selected = item;
    this.since = performance.now();
    if (item && this.data.quarters.includes(item) !== (this.tab === "quarters")) this.tab = this.data.quarters.includes(item) ? "quarters" : "landmarks";
    try {
      const u = new URL(location.href);
      if (item) u.searchParams.set("lm", item.id); else u.searchParams.delete("lm");
      history.replaceState(history.state, "", u);
    } catch { /* sandboxed frame */ }
    this.render();
    if (!item) return;
    this.open(true);
    const [x, y] = this.at.get(item.id)!;
    if (fly) this.host.go(x, y, item.widthM, ""); // no marker label: the pin carries the name
  }

  private render() {
    const W = WORDS[this.lang], list = this.list();
    const tabs = (["landmarks", "quarters"] as const).map((k) => `<button class="tab" data-tab="${k}" aria-selected="${this.tab === k}">${W[k]}</button>`).join("");
    const langs = this.data.langs.map((l) => `<button class="lang" data-lang="${l}" aria-pressed="${this.lang === l}">${l}</button>`).join("");
    const chips = this.tab === "landmarks"
      ? `<div class="chips">${this.data.categories.map((c) => `<button class="chip" data-cat="${c.id}" aria-pressed="${this.cat === c.id}">${esc(this.t(c.name))}</button>`).join("")}</div>` : "";
    const rows = list.map((i) => `<li data-id="${i.id}" aria-selected="${this.selected === i}"><span>${esc(this.t(i.name))}</span><span>${esc(this.t(i.kind))}</span></li>`).join("");
    this.panel.innerHTML = `<header>${tabs}<div class="langs">${langs}</div></header>
      <div class="tools"><input type="search" placeholder="${W.search}" aria-label="${W.search}" value="${esc(this.filter)}" autocomplete="off" spellcheck="false">${chips}</div>
      <ul>${rows || `<li class="empty">${W.none}</li>`}</ul><div class="card">${this.card()}</div>`;
    const input = this.panel.querySelector("input")!;
    input.addEventListener("input", () => { this.filter = input.value; this.renderList(); });
    this.panel.querySelectorAll<HTMLElement>("[data-tab]").forEach((b) => b.addEventListener("click", () => { this.tab = b.dataset.tab as "landmarks" | "quarters"; this.render(); }));
    this.panel.querySelectorAll<HTMLElement>("[data-lang]").forEach((b) => b.addEventListener("click", () => { this.lang = b.dataset.lang!; store.set("guide-lang", this.lang); this.render(); }));
    this.panel.querySelectorAll<HTMLElement>("[data-cat]").forEach((b) => b.addEventListener("click", () => { this.cat = this.cat === b.dataset.cat ? "" : b.dataset.cat!; this.render(); }));
    this.bindRows();
    this.panel.querySelector<HTMLElement>(".card button")?.addEventListener("click", () => this.selected && this.pick(this.selected));
  }
  /** only the rows: typing in the filter keeps the input focused */
  private renderList() {
    const W = WORDS[this.lang], ul = this.panel.querySelector("ul")!;
    ul.innerHTML = this.list().map((i) => `<li data-id="${i.id}" aria-selected="${this.selected === i}"><span>${esc(this.t(i.name))}</span><span>${esc(this.t(i.kind))}</span></li>`).join("") || `<li class="empty">${W.none}</li>`;
    this.bindRows();
  }
  private bindRows() {
    this.panel.querySelectorAll<HTMLElement>("li[data-id]").forEach((li) => li.addEventListener("click", () => this.pick(this.item(li.dataset.id!))));
  }
  private card() {
    const i = this.selected, W = WORDS[this.lang];
    if (!i) return "";
    const photo = i.photo ? `<img src="${i.photo.url}" alt="${esc(this.t(i.name))}" loading="lazy" referrerpolicy="no-referrer">
      <div class="credit">${W.photo}: <a href="${i.photo.page}" target="_blank" rel="noopener">${esc(i.photo.credit)}, ${esc(i.photo.license)}</a> · Wikimedia Commons</div>` : "";
    const more = i.url && this.t(i.url) ? `<a class="more" href="${this.t(i.url)}" target="_blank" rel="noopener">${W.more}</a>` : "";
    return `<h3>${esc(this.t(i.name))}</h3><div class="kind">${esc(this.t(i.kind))}</div>${photo}${i.text ? `<p>${esc(this.t(i.text))}</p>` : ""}
      <div class="actions"><button type="button">${W.go}</button>${more}</div>`;
  }

  /** the pins of the open tab (the selected one pulsing); names once zoomed in. `px`: canvas px per art px */
  draw(ctx: CanvasRenderingContext2D, toScreen: (x: number, y: number) => [number, number], dpr: number, px: number, now: number) {
    if (!this.isOpen) return;
    const items = this.tab === "landmarks" ? this.list() : this.data.quarters, names: Array<[string, number, number, boolean]> = [];
    for (const i of items) {
      const [x, y] = toScreen(...this.at.get(i.id)!), on = i === this.selected, r = (on ? 7 : 5) * dpr;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = this.tab === "landmarks" ? "#d64b3c" : "#2f6fa8"; ctx.fill();
      ctx.lineWidth = 2 * dpr; ctx.strokeStyle = "#fff"; ctx.stroke();
      if (on) {
        ctx.beginPath(); ctx.arc(x, y, r + (5 + 3 * Math.sin((now - this.since) / 350)) * dpr, 0, Math.PI * 2);
        ctx.lineWidth = 1.5 * dpr; ctx.strokeStyle = "rgba(214,75,60,0.6)"; ctx.stroke();
      }
      if (on || px >= 0.35) names.push([this.t(i.name), x, y - r - 6 * dpr, on]);
    }
    ctx.font = `600 ${12 * dpr}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.lineWidth = 3 * dpr; ctx.strokeStyle = "rgba(0,0,0,0.7)"; ctx.fillStyle = "#fff";
    for (const [name, x, y] of names) { ctx.strokeText(name, x, y); ctx.fillText(name, x, y); }
  }

  /** a click on the map at canvas px: picks the pin under it (true) */
  click(sx: number, sy: number, toScreen: (x: number, y: number) => [number, number], dpr: number) {
    if (!this.isOpen) return false;
    const items = this.tab === "landmarks" ? this.list() : this.data.quarters;
    const hit = items.find((i) => { const [x, y] = toScreen(...this.at.get(i.id)!); return Math.hypot(x - sx, y - sy) < 12 * dpr; });
    if (hit) this.pick(hit, false);
    return !!hit;
  }
}
