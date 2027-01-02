// deck-spec.json の各スライドの narration（読み上げ台本）を、音声合成に1枚ずつ貼れる1つのMarkdownへ書き出す。
// 使い方: node scripts/export-narration.mjs <deck-spec.json> <出力.md>
// 読み間違えやすい英語の名前は presets/readings-ja.json と deck-spec の narrationReadings でカタカナに置き換える。
// 台本のない枚、置き換えた後も英字が残る枚、見えない文字は標準エラーへ出し、終了コード2にする。
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HIDDEN = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;
// 全角の英数字と記号（ＡＩ、ＧＰＴなど）だけを半角にする。℃や㎡などは変えない。
const toHalfWidth = (text) => text.replace(/[\uFF01-\uFF5E]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xFEE0));

export function applyReadings(text, readings) {
  const sorted = [...readings].sort((a, b) => b.from.length - a.from.length);
  // 全角英数（ＡＩなど）は半角にそろえ、見えない文字を消す。
  let result = toHalfWidth(String(text)).replace(HIDDEN, "");
  const used = new Set();
  for (const { from, to } of sorted) {
    const key = toHalfWidth(from);
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // 英字で始まる・終わる表記は、英単語の一部では置き換えない（Metaverse、OpenAI、MAIL など）。
    const head = /^[A-Za-z0-9]/.test(key) ? "(?<![A-Za-z0-9])" : "";
    const tail = /[A-Za-z0-9]$/.test(key) ? "(?![A-Za-z0-9])" : "";
    const pattern = new RegExp(`${head}${escaped}${tail}`, "g");
    if (pattern.test(result)) used.add(`${from}\t${to}`);
    result = result.replace(pattern, () => to);
  }
  return { text: result, used };
}

export function buildNarration(deck, readings) {
  const issues = [];
  const used = new Set();
  const sections = [];
  for (const slide of deck.slides) {
    const number = String(slide.number).padStart(2, "0");
    const title = applyReadings(slide.title ?? "", readings).text.replace(/\s+/g, " ").trim();
    if (!slide.narration || !String(slide.narration).trim()) {
      issues.push(`slide ${slide.number}: 読み上げ台本（narration）がありません`);
      continue;
    }
    const converted = applyReadings(slide.narration, readings);
    converted.used.forEach((item) => used.add(item));
    const latin = converted.text.match(/[A-Za-z][A-Za-z0-9]*/g);
    if (latin) issues.push(`slide ${slide.number}: 英字が残っています（読み間違いのもと）: ${[...new Set(latin)].join(", ")}`);
    // 台本の中の「#」で始まる行は見出しと区別がつかないので、記号を外す。
    const body = converted.text.trim().replace(/^#+\s*/gm, "");
    sections.push(`## ${number} ${title}`, "", body, "");
  }
  const table = [...used].map((item) => item.split("\t")).map(([from, to]) => `| ${from} | ${to} |`);
  const head = [`# ${applyReadings(deck.title ?? "講座", readings).text.replace(/^#\s*/, "")} 読み上げ台本（全${deck.slides.length}枚）`, "",
    "音声合成で1枚ずつ音声にするための台本です。「## 」の見出しの下の文だけを貼ってください。", ""];
  if (table.length) head.push("読み間違えを防ぐため、次の表記を置き換えています。", "", "| スライドの表記 | 台本での書き方 |", "|---|---|", ...table, "");
  return { markdown: `${[...head, ...sections].join("\n").trimEnd()}\n`, issues };
}

async function main() {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) throw new Error("使い方: node scripts/export-narration.mjs <deck-spec.json> <出力.md>");
  const deck = JSON.parse(await readFile(input, "utf8"));
  if (!Array.isArray(deck.slides)) throw new Error("deck-spec.json に slides がありません");
  const preset = JSON.parse(await readFile(path.join(root, "presets/readings-ja.json"), "utf8"));
  const readings = [...(deck.narrationReadings ?? []), ...preset.readings];
  const { markdown, issues } = buildNarration(deck, readings);
  await writeFile(output, markdown, "utf8");
  for (const issue of issues) console.error(issue);
  console.log(`${deck.slides.length}枚の台本を書き出しました: ${output}（指摘 ${issues.length}件）`);
  if (issues.length) process.exitCode = 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
