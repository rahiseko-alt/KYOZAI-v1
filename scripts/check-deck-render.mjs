// 描画したスライドを実ブラウザで開き、はみ出しと文言の抜けを検査して、PNGとPDFを書き出す。
// 使い方: node scripts/check-deck-render.mjs <deck-spec.json> <slides.html> <出力フォルダ>
// ブラウザは apps/web の Playwright を使う。別のChromeを使うときは環境変数 KYOZAI_CHROME に実行ファイルのパスを入れる。
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { diagramTexts } from "./render-deck-html.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const normalize = (text) => String(text).replace(/\s/g, "");

// ブラウザの中で動く。枠からのはみ出しと、2行になった見出しを探す。
function findLayoutIssues(slides) {
  return slides.flatMap((slide, index) => {
    const number = index + 1;
    const issues = [];
    const outer = slide.getBoundingClientRect();
    const report = (kind, element) => issues.push(`slide ${number}: ${kind}「${element.textContent.trim().slice(0, 20)}」`);
    for (const element of slide.querySelectorAll("h2, h3, p, li, b, span, strong, text, img, svg")) {
      const rect = element.getBoundingClientRect();
      if (rect.right > outer.right - 40 || rect.left < outer.left + 40 || rect.bottom > outer.bottom - 24) report("スライドの端に近すぎます", element);
    }
    const title = slide.querySelector("h2");
    if (slide.dataset.layout !== "cover" && title.getBoundingClientRect().height > 70) report("見出しが2行です", title);
    const iconRow = slide.querySelector(".kz-icons");
    if (iconRow) {
      const range = document.createRange();
      range.selectNodeContents(title);
      if (range.getBoundingClientRect().right > iconRow.getBoundingClientRect().left - 8) report("見出しがアイコンと重なっています", title);
    }
    for (const frame of slide.querySelectorAll(".kz-compare section, .kz-sequence li, .kz-checklist li, .kz-split li, .kz-cover-points > span")) {
      const limit = frame.getBoundingClientRect();
      for (const element of frame.querySelectorAll("li, span")) {
        const range = document.createRange();
        range.selectNodeContents(element);
        const rect = range.getBoundingClientRect();
        if (rect.right > limit.right - 4 || rect.left < limit.left + 4 || rect.bottom > limit.bottom - 2) report("枠からはみ出しています", element);
      }
    }
    for (const image of slide.querySelectorAll("img")) if (!image.naturalWidth) issues.push(`slide ${number}: イラストが表示できません「${image.alt}」`);
    // 文字を持つ末端の要素どうしと、グラフの棒との重なりを探す。
    const contentRect = (element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getBoundingClientRect();
    };
    const overlaps = (a, b) => a.left < b.right - 4 && b.left < a.right - 4 && a.top + 6 < b.bottom - 6 && b.top + 6 < a.bottom - 6;
    const leaves = [...slide.querySelectorAll("h2, h3, p, li, b, span, strong, text")].filter((element) => element.textContent.trim() && !element.querySelector("b, span, li"));
    const rects = leaves.map((element) => (element.tagName === "text" ? element.getBoundingClientRect() : contentRect(element)));
    const solid = [...slide.querySelectorAll(".kz-chart rect, img")].map((element) => element.getBoundingClientRect());
    leaves.forEach((element, position) => {
      if (rects.some((rect, other) => other > position && overlaps(rects[position], rect)) || solid.some((rect) => overlaps(rects[position], rect))) report("文字が重なっています", element);
      const scale = element.tagName === "text" ? element.ownerSVGElement.getBoundingClientRect().width / element.ownerSVGElement.viewBox.baseVal.width : 1;
      if (Number.parseFloat(getComputedStyle(element).fontSize) * scale < 21) report("文字が小さすぎます", element);
    });
    for (const svg of slide.querySelectorAll("svg.kz-diagram, svg.kz-chart")) {
      const frames = [...svg.querySelectorAll("rect")].map((rect) => rect.getBoundingClientRect());
      const view = svg.getBoundingClientRect();
      for (const text of svg.querySelectorAll("text")) {
        const rect = text.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const frame = frames.find((item) => x > item.left && x < item.right && y > item.top && y < item.bottom) ?? view;
        const gap = frame === view ? -1 : 4;
        if (rect.left < frame.left + gap || rect.right > frame.right - gap) report("図の枠からはみ出しています", text);
      }
    }
    return issues;
  });
}

function missingTexts(slide, shown) {
  const expected = [slide.title, slide.section, slide.keyMessage, ...(slide.labels ?? []), ...(slide.chart ? slide.chart.items.flatMap((item) => [item.label, `${item.value}${slide.chart.unit ?? ""}`]) : slide.bullets ?? []), ...diagramTexts(slide.diagram)];
  return expected.filter((text) => text && !shown.includes(normalize(text)) && !String(text).split(": ").every((part) => shown.includes(normalize(part))))
    .map((text) => `slide ${slide.number}: 画面に出ていない文言「${text}」`);
}

async function main() {
  const [input, html, outputDir] = process.argv.slice(2);
  if (!input || !html || !outputDir) throw new Error("使い方: node scripts/check-deck-render.mjs <deck-spec.json> <slides.html> <出力フォルダ>");
  const deck = JSON.parse(await readFile(input, "utf8"));
  const { chromium } = createRequire(path.join(root, "apps/web/package.json"))("@playwright/test");
  const browser = await chromium.launch(process.env.KYOZAI_CHROME ? { executablePath: process.env.KYOZAI_CHROME } : {});
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
    await page.goto(pathToFileURL(path.resolve(html)).href);
    await page.evaluate(() => document.fonts.ready);
    const elements = await page.locator(".kz-slide").all();
    const issues = elements.length === deck.slides.length ? [] : [`枚数が違います: deck-spec ${deck.slides.length}枚、HTML ${elements.length}枚`];
    issues.push(...await page.locator(".kz-slide").evaluateAll(findLayoutIssues));
    await mkdir(outputDir, { recursive: true });
    for (const [index, element] of elements.entries()) {
      if (deck.slides[index]) issues.push(...missingTexts(deck.slides[index], normalize(await element.evaluate((node) => node.textContent))));
      await element.screenshot({ path: path.join(outputDir, `slide-${String(index + 1).padStart(2, "0")}.png`) });
    }
    await page.pdf({ path: path.join(outputDir, "slides.pdf"), width: "1280px", height: "720px", printBackground: true });
    for (const issue of issues) console.error(issue);
    console.log(`${elements.length}枚を検査しました（指摘 ${issues.length}件）: ${outputDir}`);
    if (issues.length) process.exitCode = 2;
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
