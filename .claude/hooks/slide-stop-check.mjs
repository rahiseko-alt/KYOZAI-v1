// Claude Code の Stop フック。このセッションで変えた deck-spec.json について、
// 今の画面で描画と機械の検査に合格し、役割ごとの検査も済んでいなければ、完了させずに作業を続けさせる。
// 対象は outputs/drafts/ の中で、このセッションが始まった後に変わった deck-spec.json だけ。
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { screenSha256 } from "../../scripts/check-inspection.mjs";

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const input = await new Promise((resolve) => {
  let text = "";
  process.stdin.on("data", (chunk) => { text += chunk; });
  process.stdin.on("end", () => resolve(text));
});
const event = (() => { try { return JSON.parse(input || "{}"); } catch { return {}; } })();

// セッションの始まりは、会話記録ファイルができた時刻。分からないときは直近12時間にする。
const transcript = event.transcript_path && existsSync(event.transcript_path) ? statSync(event.transcript_path) : null;
const since = transcript?.birthtimeMs ? transcript.birthtimeMs : Date.now() - 12 * 60 * 60 * 1000;
// deck-spec.json かイラストのどちらかが変わったら対象にする。
const changedAt = (deck) => {
  const dir = path.join(path.dirname(deck), "illustrations");
  const times = [statSync(deck).mtimeMs];
  if (existsSync(dir)) for (const name of readdirSync(dir)) times.push(statSync(path.join(dir, name)).mtimeMs);
  return Math.max(...times);
};

const drafts = path.join(root, "outputs/drafts");
const decks = existsSync(drafts) ? readdirSync(drafts).map((name) => path.join(drafts, name, "deck-spec.json")).filter((file) => existsSync(file) && changedAt(file) > since) : [];

const problems = [];
for (const deck of decks) {
  const name = path.relative(root, deck);
  const rendered = (() => { try { return JSON.parse(readFileSync(path.join(path.dirname(deck), "images/rendered.json"), "utf8")); } catch { return null; } })();
  let screen;
  try { screen = screenSha256(readFileSync(deck, "utf8"), path.dirname(deck)); } catch { problems.push(`${name}: deck-spec.json を読めません`); continue; }
  if (!rendered || rendered.screenSha256 !== screen) { problems.push(`${name}: 今の画面を描画・検査していません（render-deck-html.mjs と check-deck-render.mjs を実行）`); continue; }
  if (rendered.issues !== 0) { problems.push(`${name}: 機械の検査に合格していません（指摘 ${rendered.issues} 件）`); continue; }
  try {
    execFileSync(process.execPath, [path.join(root, "scripts/check-inspection.mjs"), deck], { stdio: "pipe" });
  } catch (error) {
    problems.push(`${name}: ${String(error.stderr).trim().split("\n").map((line) => line.replace(`${deck}: `, "")).join(" / ")}`);
  }
}

if (!problems.length) process.exit(0);
const message = `スライドの検査が済んでいません。直した版で描画・機械の検査・役割ごとの検査（kyozai-inspect）をしてから完了してください。\n${problems.join("\n")}`;
if (event.stop_hook_active) {
  // すでに一度止めたあとなら止め続けない（終わらなくなるのを防ぐ）。画面に警告を出し、未検査のまま終わったことを人に知らせる。
  process.stdout.write(JSON.stringify({ systemMessage: `${message}\n（検査が済まないまま終わりました）` }));
  process.exit(0);
}
console.error(message);
process.exit(2);
