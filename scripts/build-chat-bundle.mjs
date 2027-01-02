// shellやgitを使えないAI（チャット型）向けに、スライド作成に要る決まりを1枚のMarkdownへまとめる。
// 使い方: node scripts/build-chat-bundle.mjs          … bundle/kyozai-chat.md を作り直す
//         node scripts/build-chat-bundle.mjs --check  … 作り直した結果と一致するかだけを検査する
// 正本は各ファイルで、bundle/kyozai-chat.md は手で直さない。
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "bundle/kyozai-chat.md");
const SOURCES = [
  "START-HERE.md",
  ".agents/skills/kyozai-hearing/SKILL.md",
  ".agents/skills/kyozai-slide/SKILL.md",
  ".agents/skills/kyozai-proofread/SKILL.md",
  ".agents/skills/kyozai-proofread/references/checklist.md",
  ".agents/skills/kyozai-revise/SKILL.md",
  ".agents/skills/kyozai-inspect/SKILL.md",
  ".agents/skills/kyozai-narration/SKILL.md",
];

const read = (file) => readFile(path.join(root, file), "utf8").then((text) => text.replace(/\r\n/g, "\n").trim());

async function iconTable() {
  const manifest = JSON.parse(await read("assets/packs/kyozai-standard/manifest.json"));
  const rows = manifest.icons.map((icon) => `| ${icon.id} | ${icon.meaning} |`);
  const fit = Object.entries(manifest.layoutFit).map(([layout, ids]) => `| ${layout} | ${ids.join(", ")} |`);
  return [
    "## 素材パック（assets/packs/kyozai-standard）",
    "",
    manifest.style,
    "",
    "| id | 意味 |",
    "|---|---|",
    ...rows,
    "",
    "| 型 | 合うアイコン |",
    "|---|---|",
    ...fit,
    "",
    `人物イラスト: ${manifest.people.status}。${manifest.people.note}`,
    "",
    "グラフの決まり:",
    ...manifest.charts.map((chart) => `- ${chart.id}（${chart.use}）: ${chart.rule}`),
  ].join("\n");
}

async function build() {
  const parts = [
    "# KYOZAI 1枚版（shellのないAI用）",
    "",
    "このファイルは `node scripts/build-chat-bundle.mjs` で作った写し。手で直さず、正本を直して作り直す。",
    "shellのない環境では、textlint とHTML描画のスクリプトは使えない。校正は点検表の「機械検査の代わり」まで含めてAIが行い、報告に「textlint未実行」と書く。",
  ];
  for (const file of SOURCES) {
    const text = (await read(file)).replace(/^---\n[\s\S]*?\n---\n/, "").trim();
    parts.push("", "---", "", `<!-- 正本: ${file} -->`, "", text);
  }
  parts.push("", "---", "", "<!-- 正本: shared/kyozai-design-profile.json -->", "", "## 標準デザイン（kyozai-standard@1.0.0）", "", "```json", await read("shared/kyozai-design-profile.json"), "```");
  parts.push("", "---", "", "<!-- 正本: assets/packs/kyozai-standard/manifest.json -->", "", await iconTable());
  return `${parts.join("\n")}\n`;
}

async function main() {
  const text = await build();
  if (process.argv.includes("--check")) {
    const current = await readFile(output, "utf8").catch(() => "");
    if (current !== text) throw new Error("bundle/kyozai-chat.md が正本と一致しません。node scripts/build-chat-bundle.mjs で作り直してください");
    console.log("bundle/kyozai-chat.md は正本と一致しています");
    return;
  }
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, text, "utf8");
  console.log(`bundle/kyozai-chat.md を作りました（${[...text].length}字）`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
