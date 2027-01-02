// deck-spec.json の形を、描画の前に確かめる（コミット前の検査からも使う）。
// 使い方: node scripts/validate-deck.mjs <deck-spec.json> [<deck-spec.json> ...]
import { readFile } from "node:fs/promises";
import process from "node:process";
import { validateDeck } from "./render-deck-html.mjs";

let failed = 0;
for (const input of process.argv.slice(2)) {
  try {
    await validateDeck(JSON.parse(await readFile(input, "utf8")));
  } catch (error) {
    failed += 1;
    console.error(`${input}: ${error.message}`);
  }
}
console.log(`${process.argv.length - 2}件の deck-spec.json を確かめました（形の違い ${failed}件）`);
if (failed) process.exitCode = 2;
