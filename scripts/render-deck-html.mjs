// 画像生成を使わない環境向けに、deck-spec.json をKYOZAI標準デザインの配色でHTMLへ描画する。
// 使い方: node scripts/render-deck-html.mjs <deck-spec.json> <出力.html>
// 文字はすべてHTMLのテキストなので、後から直せる。アイコンは assets/packs/kyozai-standard の素材IDで指定する。
// 図（diagram）とイラスト（assets.illustration）の書き方は START-HERE.md の3章にある。
// 文字の大きさは投影で読める寸法（本文24pt相当=1280px幅で32px）に合わせ、アプリの画面用CSSとは分けて持つ。
import { realpathSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packDir = path.join(root, "assets/packs/kyozai-standard");
const MAX_ICONS = 3;
const LAYOUTS = ["cover", "focus", "compare", "sequence", "evidence", "checklist", "action"];
const CHART_LAYOUTS = ["focus", "evidence"];
const ILLUSTRATION_LAYOUTS = ["cover", "focus", "evidence", "action"];
const IMAGE_TYPES = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };
const BLUE = "#075AC8";
const BLACK = "#0A0A0A";
const SOFT = "#F2F2F2";
const MUTED = "#5D6673";
const BORDER = "#929292";

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

async function loadIcons() {
  const manifest = JSON.parse(await readFile(path.join(packDir, "manifest.json"), "utf8"));
  const icons = new Map();
  for (const icon of manifest.icons) {
    const svg = await readFile(path.join(packDir, icon.file), "utf8");
    const match = svg.match(/<svg[^>]*>([\s\S]*)<\/svg>/);
    if (!match) throw new Error(`SVGとして読めない素材です: ${icon.file}`);
    icons.set(icon.id, match[1].trim());
  }
  return icons;
}

function iconAt(icons, id, x, y, size, color) {
  if (!id) return "";
  if (!icons.has(id)) throw new Error(`素材パックにないアイコンです: ${id}`);
  return `<g transform="translate(${x},${y}) scale(${size / 24})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons.get(id)}</g>`;
}

const label = (x, y, text, { size = 30, color = BLACK, anchor = "middle", weight = 800 } = {}) =>
  text !== undefined && text !== null && text !== "" ? `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}" font-weight="${weight}">${escapeHtml(text)}</text>` : "";
const box = (x, y, width, height, fill = SOFT) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="6" fill="${fill}"/>`;
const arrow = (d) => `<path d="${d}" fill="none" stroke="${BLUE}" stroke-width="5" marker-end="url(#kz-arrow)"/>`;

function countItems(name, items, min, max) {
  if (!Array.isArray(items) || items.length < min || items.length > max) throw new Error(`diagram ${name} の要素数は${min === max ? min : `${min}〜${max}`}個です`);
  return items;
}

const DIAGRAMS = {
  // 4つの動作を繰り返す輪。最後の動作から外へ抜ける条件を exit に書く。
  loop(diagram, icons) {
    const steps = countItems("loop.steps", diagram.steps, 4, 4);
    const places = [[180, 0], [540, 0], [540, 250], [180, 250]];
    const cards = steps.map((step, index) => {
      const [x, y] = places[index];
      const last = index === 3;
      const color = last ? "#FFFFFF" : BLACK;
      return box(x, y, 300, 150, last ? BLUE : SOFT) + iconAt(icons, step.icon, x + 20, y + 22, 44, last ? "#FFFFFF" : BLUE)
        + label(x + 172, y + 58, `${index + 1} ${step.label}`, { size: 34, color }) + label(x + 150, y + 118, step.note, { size: 27, color, weight: 500 });
    }).join("");
    const exit = diagram.exit ? arrow("M175 325H136") + label(56, 318, diagram.exit.when, { size: 22 }) + label(56, 354, diagram.exit.then, { size: 27, color: BLUE }) : "";
    const notes = (diagram.notes ?? []).slice(0, 3).map((note, index) => label(1000, 190 + index * 40, note, { size: 28, color: index ? BLUE : BLACK, weight: index ? 800 : 500 })).join("");
    return [405, cards + arrow("M485 75H532") + arrow("M690 155V242") + arrow("M535 325H488") + arrow("M330 245V158") + exit + notes];
  },
  // 役割の分担。1枚に3つ並べる。
  cards(diagram, icons) {
    return [375, countItems("cards.items", diagram.items, 3, 3).map((item, index) => {
      const x = index * 380;
      return box(x, 0, 360, 370) + iconAt(icons, item.icon, x + 30, 28, 68, BLUE) + label(x + 120, 84, item.title, { size: 60 / Math.max(1, [...item.title].length / 2), anchor: "start" })
        + label(x + 335, 82, item.tag, { size: 27, color: BLUE, anchor: "end" }) + label(x + 180, 190, item.text, { size: 31 })
        + label(x + 180, 262, item.noteTitle, { size: 26, weight: 500 }) + label(x + 180, 306, item.note, { size: 27, weight: 500 });
    }).join("")];
  },
  // 結果によって次の動きが3つに分かれる。
  branch(diagram, icons) {
    const cases = countItems("branch.cases", diagram.cases, 3, 3);
    return [395, box(0, 135, 250, 120) + iconAt(icons, diagram.icon, 24, 172, 46, BLUE) + label(diagram.icon ? 150 : 125, 208, diagram.start, { size: 34 })
      + cases.map((item, index) => {
        const y = index * 140;
        return arrow(`M255 195H300V${y + 55}H352`) + box(365, y, 285, 110) + label(507, y + 67, item.when, { size: 33 })
          + arrow(`M655 ${y + 55}H702`) + box(715, y, 405, 110, BLUE) + label(740, y + 70, item.then, { size: 42, color: "#FFFFFF", anchor: "start" })
          + label(1100, y + 66, item.note, { size: 26, color: "#FFFFFF", anchor: "end", weight: 500 });
      }).join("")];
  },
  // 表。header と rows（各行は header と同じ数のセル）。先頭列は項目名、◯△✖などは大きく描く。
  table(diagram) {
    const header = countItems("table.header", diagram.header, 2, 6);
    const rows = countItems("table.rows", diagram.rows, 1, 6);
    const first = diagram.firstWidth ?? 420;
    const rest = (1120 - first) / (header.length - 1);
    const custom = Array.isArray(diagram.widths) && diagram.widths.length === header.length ? diagram.widths : null;
    const rowH = diagram.rowHeight ?? 68;
    const mark = (cell) => /^[◯○△✖×ー－]\*?$/.test(cell);
    const ws = custom ?? header.map((_, i) => (i === 0 ? first : rest));
    const xs = ws.map((_, i) => ws.slice(0, i).reduce((sum, w) => sum + w, 0));
    const head = header.map((cell, i) => box(xs[i] + 2, 0, ws[i] - 4, rowH, i === (diagram.highlight ?? -1) ? BLUE : MUTED)
      + label(i === 0 ? xs[i] + 22 : xs[i] + ws[i] / 2, rowH / 2 + 10, cell, { size: 28, color: "#FFFFFF", anchor: i === 0 ? "start" : "middle" })).join("");
    const body = rows.map((row, r) => {
      if (!Array.isArray(row) || row.length !== header.length) throw new Error("table.rows の各行は header と同じ数のセルにしてください");
      const y = (r + 1) * (rowH + 6);
      return row.map((cell, i) => {
        const hi = i === (diagram.highlight ?? -1);
        const big = i > 0 && mark(cell);
        const strokeMark = big && /[◯○△]/.test(cell);
        return box(xs[i] + 2, y, ws[i] - 4, rowH, hi ? "#E3EDFA" : SOFT)
          + (strokeMark ? `<g stroke="${/[◯○]/.test(cell) ? BLUE : BLACK}" stroke-width="2.6" paint-order="stroke">` : "<g>") + label(i === 0 ? xs[i] + 22 : xs[i] + ws[i] / 2, y + rowH / 2 + (big ? 14 : 10), cell, { size: big ? 40 : (i === 0 ? 27 : 26), color: big && /[◯○]/.test(cell) ? BLUE : BLACK, anchor: i === 0 ? "start" : "middle", weight: i === 0 ? 700 : 800 }) + "</g>";
      }).join("");
    }).join("");
    return [(rows.length + 1) * (rowH + 6), head + body];
  },
  // 大きな数字のカード。最初の3つを上の段に大きく、残り（2つまで）を下の段に並べる。
  numbers(diagram) {
    const items = countItems("numbers.items", diagram.items, 3, 5);
    const top = items.slice(0, 3).map((item, i) => {
      const x = i * 380;
      return box(x, 0, 360, 210, i === 0 ? BLUE : SOFT) + label(x + 180, 92, item.value, { size: 66, color: i === 0 ? "#FFFFFF" : BLUE, weight: 900 })
        + label(x + 180, 145, item.label, { size: 28, color: i === 0 ? "#FFFFFF" : BLACK }) + label(x + 180, 185, item.note, { size: 24, color: i === 0 ? "#FFFFFF" : MUTED, weight: 700 });
    }).join("");
    const lower = items.slice(3);
    const w = lower.length ? (1120 - (lower.length - 1) * 20) / lower.length : 0;
    const bottom = lower.map((item, i) => {
      const x = i * (w + 20);
      return box(x, 230, w, 110) + label(x + 30, 305, item.value, { size: 52, color: BLUE, anchor: "start", weight: 900 })
        + label(x + 60 + [...String(item.value)].length * 40, 282, item.label, { size: 27, anchor: "start" }) + label(x + 60 + [...String(item.value)].length * 40, 320, item.note, { size: 23, color: MUTED, anchor: "start", weight: 600 });
    }).join("");
    return [lower.length ? 340 : 210, top + bottom];
  },
  // 層（下から上へ）。layers は下の層から書く。highlight の層を青くする。
  layers(diagram) {
    const layers = countItems("layers.layers", diagram.layers, 2, 4);
    const h = 118;
    return [layers.length * (h + 10), layers.map((layer, i) => {
      const y = (layers.length - 1 - i) * (h + 10);
      const hi = i === diagram.highlight;
      const color = hi ? "#FFFFFF" : BLACK;
      return box(0, y, 1120, h, hi ? BLUE : SOFT) + label(36, y + 56, layer.name, { size: 38, color: hi ? "#FFFFFF" : BLUE, anchor: "start", weight: 900 })
        + label(36, y + 96, layer.tag, { size: 25, color, anchor: "start", weight: 700 })
        + label(330, y + 58, layer.text, { size: 30, color, anchor: "start" }) + label(330, y + 96, layer.note, { size: 25, color, anchor: "start", weight: 700 });
    }).join("")];
  },
  // 段が増えるほど足すものが増える。列ごとに積むものを下から書く。
  stairs(diagram) {
    return [395, countItems("stairs.columns", diagram.columns, 3, 3).map((column, index) => {
      const x = index * 380;
      const items = countItems("stairs.columns.items", column.items, 1, 3);
      return items.map((item, level) => {
        const added = index > 0 && level === items.length - 1;
        const y = 222 - level * 82;
        return box(x, y, 360, 72, added ? BLUE : SOFT) + label(x + 180, y + 47, `${added ? "＋ " : ""}${item}`, { color: added ? "#FFFFFF" : BLACK });
      }).join("") + label(x + 180, 345, column.title, { size: 34 }) + label(x + 180, 385, column.note, { size: 26, weight: 500 });
    }).join("")];
  },
};

function renderDiagram(diagram, icons) {
  const draw = Object.hasOwn(DIAGRAMS, diagram.type) ? DIAGRAMS[diagram.type] : null;
  if (!draw) throw new Error(`使えない図の種類です: ${diagram.type}（使えるもの: ${Object.keys(DIAGRAMS).join(", ")}）`);
  const [height, content] = draw(diagram, icons);
  return `<svg class="kz-diagram" viewBox="0 0 1120 ${height}" role="img" aria-label="${escapeHtml(diagram.caption ?? "図")}"><defs><marker id="kz-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="${BLUE}"/></marker></defs>${content}</svg>`;
}

// 図の中に出す文字。文言の照合に使うので、描画と同じ場所で定義する。
export function diagramTexts(diagram) {
  if (!diagram) return [];
  const skip = new Set(["type", "icon", "caption", "widths", "rowHeight", "highlight", "firstWidth"]);
  const collect = (value) => (typeof value === "string" ? [value] : typeof value === "number" ? [String(value)] : value && typeof value === "object" ? Object.entries(value).flatMap(([key, item]) => (skip.has(key) ? [] : collect(item))) : []);
  return collect(diagram);
}

async function illustrationHtml(illustration, deckDir) {
  const file = path.resolve(deckDir, illustration.file ?? "");
  const relative = path.relative(deckDir, file);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`イラストはdeck-spec.jsonと同じフォルダの中に置いてください: ${illustration.file}`);
  const type = IMAGE_TYPES[path.extname(file).toLowerCase()];
  if (!type) throw new Error(`使えない画像の形式です: ${illustration.file}（使えるもの: PNG, JPEG, WebP）`);
  if (!illustration.alt) throw new Error(`イラストの説明（alt）がありません: ${illustration.file}`);
  const data = await readFile(file).catch(() => { throw new Error(`イラストを読めません: ${illustration.file}`); });
  return `<img class="kz-illustration" src="data:${type};base64,${data.toString("base64")}" alt="${escapeHtml(illustration.alt)}">`;
}

// 「見出し: 内容」と書いた行は、見出しを青い行にする。
function rich(text) {
  const match = String(text).match(/^(.{1,10}?): (.+)$/);
  return match ? `<em>${escapeHtml(match[1])}</em>${escapeHtml(match[2])}` : escapeHtml(text);
}

function barChart(chart) {
  const items = chart.items ?? [];
  const max = Math.max(...items.map((item) => Number(item.value) || 0), 1);
  const rows = items.map((item, index) => {
    const width = Math.round((Number(item.value) / max) * 330);
    const y = index * 84;
    return `<text x="0" y="${y + 46}" font-size="28" font-weight="700">${escapeHtml(item.label)}</text><rect x="190" y="${y + 14}" width="${width}" height="48" fill="${Number(item.value) === max ? BLUE : BORDER}"/><text x="${202 + width}" y="${y + 48}" font-size="28" font-weight="800">${escapeHtml(item.value)}${escapeHtml(chart.unit ?? "")}</text>`;
  }).join("");
  return `<svg class="kz-chart" viewBox="0 0 640 ${items.length * 84}" role="img" aria-label="${escapeHtml(chart.caption ?? "比較グラフ")}">${rows}</svg>`;
}

function body(slide, icons, illustration) {
  const bullets = slide.bullets ?? [];
  const key = escapeHtml(slide.keyMessage);
  const lead = slide.keyMessage ? `<p class="kz-lead">${key}</p>` : "";
  const numbered = (items) => items.map((item, index) => `<li><b>${index + 1}</b><span>${rich(item)}</span></li>`).join("");
  if (slide.diagram) return lead + renderDiagram(slide.diagram, icons);
  switch (slide.layoutFamily) {
    case "cover":
      return `<p class="kz-cover-key">${key}</p><div class="kz-cover-points">${bullets.map((item, index) => `<span><b>${index + 1}</b><span>${escapeHtml(item)}</span></span>`).join("")}</div>${illustration}`;
    case "compare": {
      const middle = Math.ceil(bullets.length / 2);
      const column = (index, items) => `<section><h3>${escapeHtml(slide.labels?.[index])}</h3><ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></section>`;
      return `${lead}<div class="kz-compare">${column(0, bullets.slice(0, middle))}${column(1, bullets.slice(middle))}</div>`;
    }
    case "sequence": {
      const parallel = bullets.length > 0 && bullets.every((item) => /^.{1,10}?: /.test(item));
      return `${lead}<ol class="kz-sequence${parallel ? " parallel" : ""}">${numbered(bullets)}</ol>`;
    }
    case "checklist":
      return `${lead}<ol class="kz-checklist">${numbered(bullets)}</ol>`;
    default: {
      const right = slide.chart ? barChart(slide.chart)
        : `<ol>${slide.layoutFamily === "action" ? numbered(bullets) : bullets.map((item) => `<li><span>${rich(item)}</span></li>`).join("")}</ol>`;
      return `<div class="kz-split"><div><strong>${key}</strong>${illustration}</div>${right}</div>`;
    }
  }
}

const CSS = `@page { size: 1280px 720px; margin: 0; }
* { box-sizing: border-box; }
body { margin: 0; background: #e9edf2; color: ${BLACK}; font-family: "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic UI", "Yu Gothic", sans-serif; word-break: auto-phrase; text-wrap: balance; text-spacing-trim: trim-start; }
main { width: 1280px; margin: 0 auto; padding: 24px 0; display: grid; gap: 24px; }
.kz-slide { width: 1280px; height: 720px; position: relative; overflow: hidden; padding: 84px 80px 0; background: #FFFFFF; }
.kz-slide-header { position: absolute; top: 34px; left: 80px; right: 80px; display: flex; justify-content: space-between; font-size: 22px; font-weight: 700; color: ${MUTED}; }
.kz-slide-header span:first-child { color: ${BLUE}; }
.kz-slide h2 { font-size: 50px; line-height: 1.25; margin: 0 0 14px; font-weight: 900; }
.kz-lead { font-size: 31px; font-weight: 700; line-height: 1.4; color: ${BLUE}; margin: 0 0 34px; }
.kz-icons { position: absolute; top: 88px; right: 80px; display: flex; gap: 16px; }
.kz-icons svg { width: 54px; height: 54px; }
.kz-diagram { display: block; width: 1120px; }
.kz-chart { width: 100%; }
.kz-slide em { font-style: normal; color: ${BLUE}; display: block; font-weight: 900; }
.kz-slide ul, .kz-slide ol { list-style: none; margin: 0; padding: 0; }
.kz-compare { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; }
.kz-compare section { background: ${SOFT}; border-radius: 6px; overflow: hidden; height: 390px; display: flex; flex-direction: column; }
.kz-compare h3 { margin: 0; padding: 16px 30px; font-size: 34px; color: #FFFFFF; background: ${MUTED}; }
.kz-compare section:last-child h3 { background: ${BLUE}; }
.kz-compare ul { padding: 10px 30px; flex: 1; display: flex; flex-direction: column; justify-content: space-evenly; }
.kz-compare li { font-size: 36px; font-weight: 700; line-height: 1.4; }
.kz-sequence { display: flex; gap: 44px; }
.kz-sequence li { flex: 1 1 0; min-width: 0; height: 360px; padding: 30px 14px 0; position: relative; display: grid; place-items: center; background: ${SOFT}; border-radius: 6px; font-size: 34px; font-weight: 800; line-height: 1.45; text-align: center; }
.kz-sequence li > span { max-width: 100%; }
.kz-sequence b { position: absolute; left: 0; top: 0; width: 64px; height: 64px; display: grid; place-items: center; background: ${BLUE}; color: #FFFFFF; border-radius: 6px 0; }
.kz-sequence:not(.parallel) li:not(:last-child)::after { content: ""; position: absolute; right: -33px; top: 50%; border: 12px solid transparent; border-left: 18px solid ${BLUE}; transform: translateY(-50%); }
.kz-checklist { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; }
.kz-checklist li { min-height: 182px; padding: 20px 26px; display: flex; gap: 22px; align-items: center; background: ${SOFT}; border-radius: 6px; font-size: 33px; font-weight: 800; line-height: 1.4; }
.kz-checklist b, .kz-split b { flex: 0 0 58px; height: 58px; display: grid; place-items: center; border-radius: 50%; background: ${BLUE}; color: #FFFFFF; font-size: 30px; }
.kz-split { display: grid; grid-template-columns: 440px 1fr; gap: 56px; align-items: center; height: 480px; }
.kz-split strong { display: block; font-size: 46px; line-height: 1.45; color: ${BLUE}; font-weight: 900; }
.kz-split ol { display: grid; gap: 18px; }
.kz-split li { display: flex; gap: 20px; align-items: center; background: ${SOFT}; border-radius: 6px; padding: 20px 26px; font-size: 32px; font-weight: 700; line-height: 1.4; }
.kz-split .kz-illustration { width: 100%; height: 300px; margin-top: 24px; }
.kz-footnote { position: absolute; left: 80px; right: 80px; bottom: 28px; margin: 0; font-size: 22px; line-height: 1.4; color: #2F3640; font-weight: 600; }
.kz-slide:has(.kz-callout) .kz-sequence li { height: 336px; }
.kz-slide:has(.kz-callout) .kz-split { height: 410px; }
.kz-callout { margin: 26px 0 0; font-size: 30px; line-height: 1.4; font-weight: 800; color: ${BLUE}; }
.kz-sequence li, .kz-split li, .kz-cover-points > span { border: 2px solid #D3D8DE; }
.kz-illustration { display: block; object-fit: contain; object-position: center; }
.layout-cover { padding-top: 190px; }
.layout-cover h2 { font-size: 84px; margin-bottom: 24px; }
.kz-cover-key { font-size: 38px; font-weight: 800; color: ${BLUE}; margin: 0 0 84px; }
.kz-cover-points { display: flex; gap: 24px; }
.kz-cover-points > span { flex: 1 1 0; display: flex; gap: 16px; align-items: center; background: ${SOFT}; border-radius: 6px; padding: 26px 24px; font-size: 29px; font-weight: 800; line-height: 1.4; }
.kz-cover-points b { color: ${BLUE}; font-size: 44px; }
.layout-cover.has-illustration { padding-top: 120px; }
.layout-cover.has-illustration h2, .layout-cover.has-illustration .kz-cover-key { max-width: 640px; }
.layout-cover.has-illustration h2 { font-size: 68px; }
.layout-cover.has-illustration .kz-cover-key { font-size: 34px; }
.layout-cover .kz-illustration { position: absolute; right: 80px; top: 80px; width: 440px; height: 360px; }
.layout-cover.has-illustration:not(:has(.kz-cover-points > span)) { padding-top: 272px; }
.layout-cover.has-illustration:not(:has(.kz-cover-points > span)) .kz-illustration { top: 180px; }
.layout-cover.has-illustration .kz-cover-points { position: absolute; left: 80px; right: 80px; bottom: 90px; }
@media print { body { background: #FFFFFF; } main { padding: 0; gap: 0; display: block; } .kz-slide { break-after: page; } .kz-slide:last-child { break-after: auto; } }`;

// 描けない指定を黙って無視すると、抜けに気づけない。描く前に止める。
function assertSlide(slide) {
  if (!LAYOUTS.includes(slide.layoutFamily)) throw new Error(`使えない型です: ${slide.layoutFamily}`);
  if (slide.bullets !== undefined && !Array.isArray(slide.bullets)) throw new Error("bullets は配列で書いてください");
  if (slide.diagram && (slide.bullets ?? []).length) throw new Error("図を使うスライドの bullets は空にしてください");
  if (slide.layoutFamily === "compare" && !slide.diagram && (slide.labels ?? []).filter(Boolean).length !== 2) throw new Error("compare には labels が2つ要ります");
  if (slide.assets?.illustration && (slide.diagram || !ILLUSTRATION_LAYOUTS.includes(slide.layoutFamily))) throw new Error(`イラストは図のない ${ILLUSTRATION_LAYOUTS.join("・")} の型にだけ置けます`);
  if (slide.layoutFamily === "cover" && slide.assets?.illustration && slide.assets.icons?.length) throw new Error("表紙では、アイコンとイラストのどちらか1つを使ってください");
  if (slide.chart) {
    if (slide.chart.type !== "bar-compare") throw new Error(`使えないグラフの種類です: ${slide.chart.type}（使えるもの: bar-compare）`);
    if (slide.diagram || !CHART_LAYOUTS.includes(slide.layoutFamily)) throw new Error(`グラフは図のない ${CHART_LAYOUTS.join("・")} の型にだけ置けます`);
    const items = slide.chart.items;
    if (!Array.isArray(items) || items.length < 2 || items.length > 5) throw new Error("グラフの項目数は2〜5個です");
    for (const item of items) if (typeof item.value !== "number" || !Number.isFinite(item.value) || item.value < 0) throw new Error(`グラフの値は0以上の数値で書いてください: ${item.value}`);
  }
}

// 描画の前に、shared/schemas/kyozai-render-deck.schema.json の形と合うかを確かめる（欄の綴り間違いを止める）。
export async function validateDeck(deck) {
  const loadAjv = () => import("ajv");
  let Ajv;
  try {
    ({ default: Ajv } = await loadAjv());
  } catch (error) {
    const { ensureRenderEnv } = await import("./ensure-render-env.mjs");
    if (!ensureRenderEnv("形の検査の道具（ajv）が入っていない")) throw error;
    ({ default: Ajv } = await loadAjv());
  }
  const schema = JSON.parse(await readFile(new URL("../shared/schemas/kyozai-render-deck.schema.json", import.meta.url), "utf8"));
  const validate = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const numbers = Array.isArray(deck?.slides) ? deck.slides.map((slide) => slide?.number) : [];
  const duplicated = numbers.filter((number, index) => numbers.indexOf(number) !== index);
  if (validate(deck) && !duplicated.length) return;
  if (!validate.errors) validate.errors = [];
  const lines = validate.errors.map((error) => `${error.instancePath || "(全体)"} ${error.message}${error.params?.additionalProperty ? `: ${error.params.additionalProperty}` : ""}${error.params?.allowedValues ? `（使えるもの: ${error.params.allowedValues.join(", ")}）` : ""}`);
  if (duplicated.length) lines.push(`slides の number が重なっています: ${[...new Set(duplicated)].join(", ")}`);
  throw new Error(`deck-spec.json の形が違います:\n${lines.join("\n")}`);
}

export async function renderDeck(deck, deckDir) {
  const { screenSha256 } = await import("./check-inspection.mjs");
  const screen = screenSha256(deck, deckDir);
  const icons = await loadIcons();
  const total = deck.slides.length;
  const slides = [];
  for (const slide of deck.slides) {
    try {
      assertSlide(slide);
      const ids = (slide.assets?.icons ?? []).slice(0, MAX_ICONS);
      const iconRow = ids.length ? `<div class="kz-icons">${ids.map((id, index) => `<svg viewBox="0 0 24 24" aria-hidden="true">${iconAt(icons, id, 0, 0, 24, index ? BLACK : BLUE)}</svg>`).join("")}</div>` : "";
      const wanted = slide.assets?.illustration;
      const illustration = wanted ? await illustrationHtml(wanted, deckDir) : "";
      const layout = escapeHtml(slide.layoutFamily);
      slides.push(`<section class="kz-slide layout-${layout}${illustration ? " has-illustration" : ""}" data-layout="${layout}"><div class="kz-slide-header"><span>${escapeHtml(slide.section)}</span><span>${slide.number} / ${total}</span></div><h2>${escapeHtml(slide.title)}</h2>${iconRow}${body(slide, icons, illustration)}${slide.callout ? `<p class="kz-callout">${escapeHtml(slide.callout)}</p>` : ""}${slide.footnote ? `<p class="kz-footnote">${escapeHtml(slide.footnote)}</p>` : ""}</section>`);
    } catch (error) {
      throw new Error(`slide ${slide.number}: ${error.message}`, { cause: error });
    }
  }
  return `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="kyozai-screen-sha256" content="${screen}"><title>${escapeHtml(deck.title)}</title>
<style>
${CSS}
</style></head>
<body><main>
${slides.join("\n")}
</main></body></html>
`;
}

async function main() {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) throw new Error("使い方: node scripts/render-deck-html.mjs <deck-spec.json> <出力.html>");
  const deck = JSON.parse(await readFile(input, "utf8"));
  await validateDeck(deck);
  if (!Array.isArray(deck.slides)) throw new Error("deck-spec.json に slides がありません");
  await writeFile(output, await renderDeck(deck, path.dirname(path.resolve(input))), "utf8");
  console.log(`${deck.slides.length}枚を描画しました: ${output}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
