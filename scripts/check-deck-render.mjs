// 描画したスライドを実ブラウザで開き、はみ出しと文言の抜けを検査して、PNGとPDFを書き出す。
// 使い方: node scripts/check-deck-render.mjs <deck-spec.json> <slides.html> <出力フォルダ>
// ブラウザは apps/web の Playwright を使う。別のChromeを使うときは環境変数 KYOZAI_CHROME に実行ファイルのパスを入れる。
import { readFileSync, realpathSync, statSync } from "node:fs";
import os from "node:os";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { screenSha256 } from "./check-inspection.mjs";
import { ensureRenderEnv } from "./ensure-render-env.mjs";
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
    // 改行の位置。行の終わりに1〜2文字だけ落ちた切れ端と、英単語の途中での改行を探す。
    const blocks = new Map();
    const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.parentElement.closest("svg, .kz-slide-header")) continue;
      let block = node.parentElement;
      while (block !== slide && getComputedStyle(block).display === "inline") block = block.parentElement;
      for (let i = 0; i < node.length; i += 1) {
        const char = node.data[i];
        const lines = blocks.get(block) ?? [];
        blocks.set(block, lines);
        if (!char.trim()) { lines.space = true; continue; }
        const range = document.createRange();
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const rect = range.getBoundingClientRect();
        if (!rect.width) continue;
        const line = lines.find((item) => Math.abs(item.top - rect.top) < rect.height / 2);
        if (line) line.text += char; else lines.push({ top: rect.top, text: char, afterSpace: Boolean(lines.space) });
        lines.space = false;
      }
    }
    for (const [block, lines] of blocks) {
      if (lines.length < 2) continue;
      lines.sort((x, y) => x.top - y.top);
      const last = lines[lines.length - 1].text.replace(/[、。，．！？!?）」』]/g, "");
      if ([...last].length <= 2) report("改行で短い切れ端が次の行に落ちています", block);
      lines.slice(1).forEach((line, index) => {
        if (!line.afterSpace && /[A-Za-z0-9]$/.test(lines[index].text) && /^[A-Za-z0-9]/.test(line.text)) report("英単語や数字の途中で改行しています", block);
      });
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
      if (rects[position].right > outer.right - 40 || rects[position].left < outer.left + 40 || rects[position].bottom > outer.bottom - 24) report("スライドの端に近すぎます", element);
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

// 画面に出さない決まりの文字。見えない文字（改行位置の細工）と、出典・URL・但し書き。
const HIDDEN = /[\u200B-\u200D\u2060\uFEFF\u00AD]/;
function ruleIssues(slide) {
  const texts = [slide.title, slide.section, slide.keyMessage, slide.callout, slide.footnote, ...(slide.labels ?? []), ...(slide.bullets ?? []), ...diagramTexts(slide.diagram)].filter(Boolean).map(String);
  const issues = [];
  for (const text of texts) if (HIDDEN.test(text)) issues.push(`slide ${slide.number}: 見えない文字が入っています「${text.replace(new RegExp(HIDDEN.source, "g"), "").slice(0, 20)}」（改行位置は描画に任せる）`);
  for (const text of texts) if (/出典\s*[:：]|※|[（(]出典/.test(text) || (!slide.allowUrl && /https?:\/\//.test(text))) issues.push(`slide ${slide.number}: 出典・URL・但し書きは画面に出さず、話すメモか出典ファイルへ「${text.slice(0, 20)}」（受講者に開いてもらうURLなら、その枚に "allowUrl": true）`);
  return issues;
}

function missingTexts(slide, shown) {
  const expected = [slide.title, slide.section, slide.keyMessage, ...(slide.labels ?? []), ...(slide.chart ? slide.chart.items.flatMap((item) => [item.label, `${item.value}${slide.chart.unit ?? ""}`]) : slide.bullets ?? []), ...diagramTexts(slide.diagram)];
  return expected.filter((text) => text && !shown.includes(normalize(text)) && !String(text).split(": ").every((part) => shown.includes(normalize(part))))
    .map((text) => `slide ${slide.number}: 画面に出ていない文言「${text}」`);
}

// 使うChromium: 環境変数 KYOZAI_CHROME → setup-render-env.sh が残した .kyozai/env.json → Playwright標準。
// .kyozai/env.json のパスは、誰でも書ける場所なら自分のもので他人が書き換えられないときだけ使う。
function safeSavedPath(file) {
  try {
    const real = realpathSync(file);
    const stat = statSync(real);
    const shared = [file, real].some((item) => item.startsWith("/tmp/") || item.startsWith(`${os.tmpdir()}/`));
    if (shared && (stat.mode & 0o002 || (typeof process.getuid === "function" && stat.uid !== process.getuid()))) return undefined;
    return file;
  } catch {
    return undefined;
  }
}

function chromePath() {
  if (process.env.KYOZAI_CHROME) return process.env.KYOZAI_CHROME;
  try {
    const saved = JSON.parse(readFileSync(path.join(root, ".kyozai/env.json"), "utf8")).chrome;
    return saved ? safeSavedPath(saved) : undefined;
  } catch {
    return undefined;
  }
}

// 起動できなければ、講師に頼まず、描画環境の準備を自分で1回実行してからやり直す。
async function launchBrowser(chromium) {
  const launch = () => chromium.launch(chromePath() ? { executablePath: chromePath() } : {});
  try {
    return await launch();
  } catch (error) {
    if (!ensureRenderEnv(`Chromiumを起動できない（${error.message.split("\n")[0].slice(0, 80)}）`)) throw error;
    return launch();
  }
}

function loadPlaywright() {
  const load = () => createRequire(path.join(root, "apps/web/package.json"))("@playwright/test");
  try {
    return load();
  } catch (error) {
    if (!ensureRenderEnv("描画の道具（Playwright）が入っていない")) throw error;
    return load();
  }
}

async function main() {
  const [input, html, outputDir] = process.argv.slice(2);
  if (!input || !html || !outputDir) throw new Error("使い方: node scripts/check-deck-render.mjs <deck-spec.json> <slides.html> <出力フォルダ>");
  const deck = JSON.parse(await readFile(input, "utf8"));
  const { chromium } = loadPlaywright();
  const browser = await launchBrowser(chromium);
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
    await page.goto(pathToFileURL(path.resolve(html)).href);
    await page.evaluate(() => document.fonts.ready);
    const elements = await page.locator(".kz-slide").all();
    const screen = screenSha256(deck, path.dirname(path.resolve(input)));
    const drawn = await page.evaluate(() => document.querySelector('meta[name="kyozai-screen-sha256"]')?.content ?? null);
    const issues = elements.length === deck.slides.length ? [] : [`枚数が違います: deck-spec ${deck.slides.length}枚、HTML ${elements.length}枚`];
    if (drawn !== screen) issues.push("slides.html が今の deck-spec.json（とイラスト）から描画されていません。render-deck-html.mjs で描画し直してください");
    issues.push(...await page.locator(".kz-slide").evaluateAll(findLayoutIssues));
    await mkdir(outputDir, { recursive: true });
    for (const [index, element] of elements.entries()) {
      if (deck.slides[index]) issues.push(...ruleIssues(deck.slides[index]), ...missingTexts(deck.slides[index], normalize(await element.evaluate((node) => node.textContent))));
      await element.screenshot({ path: path.join(outputDir, `slide-${String(index + 1).padStart(2, "0")}.png`) });
    }
    const pdf = await page.pdf({ path: path.join(outputDir, "slides.pdf"), width: "1280px", height: "720px", printBackground: true });
    const pages = (pdf.toString("latin1").match(/\/Type\s*\/Page(?!s)/g) ?? []).length;
    if (pages !== deck.slides.length) issues.push(`PDFのページ数が違います: deck-spec ${deck.slides.length}枚、PDF ${pages}ページ`);
    const unique = [...new Set(issues)];
    await writeFile(path.join(outputDir, "rendered.json"), `${JSON.stringify({ screenSha256: screen, slides: elements.length, issues: unique.length, checkedAt: new Date().toISOString() }, null, 2)}\n`);
    for (const issue of unique) console.error(issue);
    console.log(`${elements.length}枚を検査しました（指摘 ${unique.length}件）: ${outputDir}`);
    if (unique.length) process.exitCode = 2;
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
