// 役割ごとの検査（kyozai-inspect）の記録が、今の deck-spec.json の画面に対するものかを確かめる。
// 使い方: node scripts/check-inspection.mjs <deck-spec.json> [<deck-spec.json> ...]
// 記録がない・古い・4役がそろわない・重い指摘が残る、のどれかなら終了コード2。
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

export const ROLES = ["受講者", "流れ", "事実", "デザイン"];
// 画面に出ない欄（講師台本、読み上げ台本、読み方の辞書）は、ハッシュに含めない。台本を足しても再検査にならない。
const OFF_SCREEN = new Set(["speakerNotes", "narration", "narrationReadings", "scriptCharacters", "durationSeconds", "totalScriptCharacters", "totalDurationSeconds"]);
const stable = (value) => (Array.isArray(value) ? value.map(stable) : value && typeof value === "object"
  ? Object.fromEntries(Object.keys(value).filter((key) => !OFF_SCREEN.has(key)).sort().map((key) => [key, stable(value[key])])) : value);

// deckDir を渡すと、イラスト画像の中身もハッシュに入れる（画像を差し替えたら再検査になる）。
export function screenSha256(deck, deckDir = null) {
  const parsed = typeof deck === "string" ? JSON.parse(deck) : deck;
  const hash = createHash("sha256").update(JSON.stringify(stable(parsed)));
  if (deckDir) {
    for (const slide of parsed.slides ?? []) {
      const file = slide?.assets?.illustration?.file;
      if (!file) continue;
      try { hash.update(readFileSync(path.resolve(deckDir, file))); } catch { hash.update(`missing:${file}`); }
    }
  }
  return hash.digest("hex");
}

export function inspectionIssues(deckText, ledger, deckDir = null) {
  if (!ledger) return ["検査の記録（inspection/ledger.json）がありません。kyozai-inspect を通してください"];
  const issues = [];
  if (ledger.screenSha256 !== screenSha256(deckText, deckDir)) issues.push("検査の記録が今の画面のものではありません（直したあとの再検査が要ります）");
  const inspectors = Array.isArray(ledger.inspectors) ? ledger.inspectors.filter((item) => item && typeof item === "object") : [];
  for (const role of ROLES) if (!inspectors.some((item) => item.role === role)) issues.push(`検査役「${role}」の記録がありません`);
  for (const item of inspectors) {
    if (item.blind !== true) issues.push(`検査役「${item.role}」がブラインドではありません`);
    if (!Number.isInteger(item.severeOpen) || item.severeOpen < 0) issues.push(`検査役「${item.role}」の severeOpen を0以上の整数で書いてください`);
    else if (item.severeOpen > 0) issues.push(`検査役「${item.role}」の重い指摘が ${item.severeOpen} 件残っています`);
  }
  return issues;
}

async function main() {
  const inputs = process.argv.slice(2);
  if (inputs[0] === "--hash") {
    for (const input of inputs.slice(1)) console.log(screenSha256(await readFile(input, "utf8"), path.dirname(path.resolve(input))));
    return;
  }
  if (!inputs.length) throw new Error("使い方: node scripts/check-inspection.mjs <deck-spec.json> [<deck-spec.json> ...]");
  let total = 0;
  for (const input of inputs) {
    const deckText = await readFile(input, "utf8");
    const ledger = await readFile(path.join(path.dirname(input), "inspection/ledger.json"), "utf8").then(JSON.parse, () => null);
    const issues = inspectionIssues(deckText, ledger, path.dirname(path.resolve(input)));
    for (const issue of issues) console.error(`${input}: ${issue}`);
    total += issues.length;
  }
  console.log(`${inputs.length}件の検査記録を確かめました（指摘 ${total}件）`);
  if (total) process.exitCode = 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
