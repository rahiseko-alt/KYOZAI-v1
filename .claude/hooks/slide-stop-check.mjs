// Claude Code の Stop フック。この作業で変えた deck-spec.json について、
// 描画・機械の検査・役割ごとの検査が今の版で済んでいなければ、完了させずに作業を続けさせる。
// 対象は outputs/drafts/ の中で、直近12時間に変えた deck-spec.json だけ。
import { existsSync, readdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import process from "node:process";

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const input = await new Promise((resolve) => {
  let text = "";
  process.stdin.on("data", (chunk) => { text += chunk; });
  process.stdin.on("end", () => resolve(text));
});
const event = (() => { try { return JSON.parse(input || "{}"); } catch { return {}; } })();

const drafts = path.join(root, "outputs/drafts");
const recent = Date.now() - 12 * 60 * 60 * 1000;
const decks = existsSync(drafts) ? readdirSync(drafts).map((name) => path.join(drafts, name, "deck-spec.json")).filter((file) => existsSync(file) && statSync(file).mtimeMs > recent) : [];

const problems = [];
for (const deck of decks) {
  const dir = path.dirname(deck);
  const pdf = path.join(dir, "images/slides.pdf");
  if (!existsSync(pdf) || statSync(pdf).mtimeMs < statSync(deck).mtimeMs) {
    problems.push(`${path.relative(root, deck)}: 直した版を描画していません（render-deck-html.mjs と check-deck-render.mjs を実行）`);
    continue;
  }
  try {
    execFileSync(process.execPath, [path.join(root, "scripts/check-inspection.mjs"), deck], { stdio: "pipe" });
  } catch (error) {
    problems.push(`${path.relative(root, deck)}: ${String(error.stderr).trim().split("\n").map((line) => line.replace(`${deck}: `, "")).join(" / ")}`);
  }
}

if (!problems.length) process.exit(0);
const message = `スライドの検査が済んでいません。kyozai-inspect で役割ごとの検査をやり直してから完了してください。\n${problems.join("\n")}`;
if (event.stop_hook_active) {
  // すでに一度止めたあとなら、同じ理由で止め続けない（終わらなくなるのを防ぐ）。完了報告で未検査と書かせる。
  console.error(`${message}\n（検査していないことを、完了報告に必ず書いてください）`);
  process.exit(0);
}
console.error(message);
process.exit(2);
