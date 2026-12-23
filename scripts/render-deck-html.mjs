// 画像生成を使えない環境向けに、deck-spec.json をKYOZAI標準デザインのHTMLへ描画する。
// 使い方: node scripts/render-deck-html.mjs <deck-spec.json> <出力.html>
// 見た目の正本はアプリと同じ apps/web/app/globals.css の .kz-* 規則で、ここでは読み込むだけにする。
// 文字はすべてHTMLのテキストなので、後から直せる。アイコンは assets/packs/kyozai-standard の素材IDで指定する。
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packDir = path.join(root, "assets/packs/kyozai-standard");
const MAX_ICONS = 3;

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

async function slideCss() {
  const css = await readFile(path.join(root, "apps/web/app/globals.css"), "utf8");
  const rules = [];
  let depth = 0;
  for (const line of css.split("\n")) {
    if (depth === 0 && line.startsWith(".kz-")) rules.push(line);
    depth += (line.match(/{/g) ?? []).length - (line.match(/}/g) ?? []).length;
  }
  if (!rules.length) throw new Error("globals.css に .kz-* の規則が見つかりません");
  return rules.join("\n");
}

async function iconSvg(manifest, id) {
  const icon = manifest.icons.find((item) => item.id === id);
  if (!icon) throw new Error(`素材パックにないアイコンです: ${id}`);
  const svg = await readFile(path.join(packDir, icon.file), "utf8");
  const start = svg.indexOf("<svg");
  if (start < 0) throw new Error(`SVGとして読めない素材です: ${icon.file}`);
  // 素材パックのSVGは先頭のライセンス注記だけを外し、<svg>要素から使う。
  return svg.slice(start).trim();
}

function list(items) {
  return `<ul class="kz-bullets">${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
}

function barChart(chart) {
  const items = chart.items ?? [];
  const max = Math.max(...items.map((item) => Number(item.value) || 0), 1);
  const top = items.reduce((best, item) => (Number(item.value) > Number(best.value) ? item : best), items[0] ?? {});
  const rows = items.map((item, index) => {
    const width = Math.round((Number(item.value) / max) * 300);
    const fill = item === top ? "#075AC8" : "#929292";
    const y = index * 34;
    return `<text x="0" y="${y + 18}" font-size="14">${escapeHtml(item.label)}</text><rect x="120" y="${y + 4}" width="${width}" height="20" fill="${fill}"/><text x="${126 + width}" y="${y + 19}" font-size="14" font-weight="700">${escapeHtml(item.value)}${escapeHtml(chart.unit ?? "")}</text>`;
  }).join("");
  return `<svg class="kz-chart" viewBox="0 0 480 ${items.length * 34}" role="img" aria-label="${escapeHtml(chart.caption ?? "比較グラフ")}">${rows}</svg>`;
}

function body(slide) {
  const bullets = slide.bullets ?? [];
  const extra = slide.chart?.type === "bar-compare" ? barChart(slide.chart) : list(bullets);
  switch (slide.layoutFamily) {
    case "cover":
      return `<div class="kz-cover-body"><p class="kz-key-message">${escapeHtml(slide.keyMessage)}</p><div class="kz-cover-points">${bullets.map((item, index) => `<span><b>${String(index + 1).padStart(2, "0")}</b>${escapeHtml(item)}</span>`).join("")}</div></div>`;
    case "compare": {
      const middle = Math.ceil(bullets.length / 2);
      return `<div class="kz-compare"><section><span>${escapeHtml(slide.labels?.[0])}</span>${list(bullets.slice(0, middle))}</section><section><span>${escapeHtml(slide.labels?.[1])}</span>${list(bullets.slice(middle))}</section></div>`;
    }
    case "sequence":
      return `<ol class="kz-sequence">${bullets.map((item, index) => `<li><b>${index + 1}</b><span>${escapeHtml(item)}</span></li>`).join("")}</ol>`;
    case "checklist":
      return `<div class="kz-checklist">${bullets.map((item) => `<p><span>✓</span>${escapeHtml(item)}</p>`).join("")}</div>`;
    case "action":
      return `<div class="kz-action"><p>${escapeHtml(slide.keyMessage)}</p><ol>${bullets.map((item, index) => `<li><b>${index + 1}</b>${escapeHtml(item)}</li>`).join("")}</ol></div>`;
    case "evidence":
      return `<div class="kz-evidence"><strong>${escapeHtml(slide.keyMessage)}</strong>${extra}</div>`;
    default:
      return `<div class="kz-focus"><strong>${escapeHtml(slide.keyMessage)}</strong>${extra}</div>`;
  }
}

async function main() {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) throw new Error("使い方: node scripts/render-deck-html.mjs <deck-spec.json> <出力.html>");
  const deck = JSON.parse(await readFile(input, "utf8"));
  const manifest = JSON.parse(await readFile(path.join(packDir, "manifest.json"), "utf8"));
  const total = deck.slides.length;
  const slides = [];
  for (const slide of deck.slides) {
    const ids = (slide.assets?.icons ?? []).slice(0, MAX_ICONS);
    const icons = ids.length ? `<div class="kz-icons">${(await Promise.all(ids.map((id) => iconSvg(manifest, id)))).join("")}</div>` : "";
    slides.push(`<section class="kz-slide layout-${escapeHtml(slide.layoutFamily)}" data-layout="${escapeHtml(slide.layoutFamily)}"><div class="kz-slide-header"><span></span><span>${String(slide.number).padStart(2, "0")} / ${String(total).padStart(2, "0")}</span></div><h2>${escapeHtml(slide.title)}</h2><div class="kz-title-rule"></div>${icons}${body(slide)}</section>`);
  }
  const html = `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><title>${escapeHtml(deck.title)}</title>
<style>
body { margin: 0; background: #e9edf2; font-family: "Noto Sans JP", "Yu Gothic UI", "Yu Gothic", sans-serif; }
main { width: 1280px; margin: 0 auto; padding: 24px 0; display: grid; gap: 24px; }
.kz-icons { display: flex; gap: 14px; margin-bottom: 2%; }
.kz-icons svg { width: 40px; height: 40px; }
.kz-icons svg:first-child { color: #075AC8; }
.kz-chart { width: 100%; height: auto; }
@media print { body { background: white; } main { padding: 0; gap: 0; } .kz-slide { box-shadow: none; break-after: page; } }
${await slideCss()}
</style></head>
<body><main>
${slides.join("\n")}
</main></body></html>
`;
  await writeFile(output, html, "utf8");
  console.log(`${total}枚を描画しました: ${output}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
