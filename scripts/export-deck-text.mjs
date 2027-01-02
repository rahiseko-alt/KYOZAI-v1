// deck-spec.json の表示文言と講師台本を、textlintへ渡せるMarkdownへ書き出す。
// 使い方: node scripts/export-deck-text.mjs <deck-spec.json> <出力.md>
// 表示文言の長さ（スマホ全体表示で読めるか）もここで機械検査し、超えた行を標準エラーへ出す。
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { diagramTexts } from "./render-deck-html.mjs";

const LIMITS = { title: 28, keyMessage: 40, bullet: 30, label: 10 };

function lengthIssues(slide) {
  const issues = [];
  const check = (kind, text) => {
    const length = [...text].length;
    if (length > LIMITS[kind]) issues.push(`slide ${slide.number} ${kind}: ${length}字（上限${LIMITS[kind]}字）「${text}」`);
  };
  check("title", slide.title ?? "");
  if (slide.keyMessage) check("keyMessage", slide.keyMessage);
  for (const bullet of slide.bullets ?? []) check("bullet", bullet);
  for (const label of slide.labels ?? []) check("label", label);
  return issues;
}

function toMarkdown(deck) {
  const lines = [`# ${deck.title ?? "講座"}`, ""];
  for (const slide of deck.slides ?? []) {
    lines.push(`## ${slide.title}`, "");
    if (slide.keyMessage) lines.push(slide.keyMessage, "");
    for (const bullet of slide.bullets ?? []) lines.push(`- ${bullet}`);
    for (const text of [...(slide.labels ?? []), ...diagramTexts(slide.diagram)]) lines.push(`- ${text}`);
    if ((slide.bullets ?? []).length || (slide.labels ?? []).length || slide.diagram) lines.push("");
    if (slide.speakerNotes) lines.push(`### 台本 ${slide.number}`, "", slide.speakerNotes, "");
    if (slide.narration) lines.push(`### 読み上げ ${slide.number}`, "", slide.narration, "");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

async function main() {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) throw new Error("使い方: node scripts/export-deck-text.mjs <deck-spec.json> <出力.md>");
  const deck = JSON.parse(await readFile(input, "utf8"));
  if (!Array.isArray(deck.slides)) throw new Error("deck-spec.json に slides がありません");
  await mkdir(path.dirname(path.resolve(output)), { recursive: true });
  await writeFile(output, toMarkdown(deck), "utf8");
  const issues = deck.slides.flatMap(lengthIssues);
  for (const issue of issues) console.error(issue);
  console.log(`${deck.slides.length}枚を書き出しました: ${output}（長さの指摘 ${issues.length}件）`);
  if (issues.length) process.exitCode = 2;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
