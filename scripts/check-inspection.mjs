// 役割ごとの検査（kyozai-inspect）の記録が、今の deck-spec.json に対するものかを確かめる。
// 使い方: node scripts/check-inspection.mjs <deck-spec.json> [<deck-spec.json> ...]
// 記録がない・古い・4役がそろわない・重い指摘が残る、のどれかなら終了コード2。
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

export const ROLES = ["受講者", "流れ", "事実", "デザイン"];

export function inspectionIssues(deckText, ledger) {
  if (!ledger) return ["検査の記録（inspection/ledger.json）がありません。kyozai-inspect を通してください"];
  const issues = [];
  const sha = createHash("sha256").update(deckText).digest("hex");
  if (ledger.deckSha256 !== sha) issues.push("検査の記録が今の deck-spec.json のものではありません（直したあとの再検査が要ります）");
  const inspectors = Array.isArray(ledger.inspectors) ? ledger.inspectors : [];
  for (const role of ROLES) if (!inspectors.some((item) => item.role === role)) issues.push(`検査役「${role}」の記録がありません`);
  for (const item of inspectors) {
    if (item.blind !== true) issues.push(`検査役「${item.role}」がブラインドではありません`);
    if (Number(item.severeOpen) > 0) issues.push(`検査役「${item.role}」の重い指摘が ${item.severeOpen} 件残っています`);
  }
  return issues;
}

async function main() {
  const inputs = process.argv.slice(2);
  if (!inputs.length) throw new Error("使い方: node scripts/check-inspection.mjs <deck-spec.json> [<deck-spec.json> ...]");
  let total = 0;
  for (const input of inputs) {
    const deckText = await readFile(input, "utf8");
    const ledger = await readFile(path.join(path.dirname(input), "inspection/ledger.json"), "utf8").then(JSON.parse, () => null);
    const issues = inspectionIssues(deckText, ledger);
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
