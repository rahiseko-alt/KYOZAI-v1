import assert from "node:assert/strict";
import test from "node:test";
import { applyReadings, buildNarration } from "./export-narration.mjs";

const readings = [{ from: "AI", to: "エーアイ" }, { from: "Claude Code", to: "クロードコード" }, { from: "Claude", to: "クロード" }];

test("長い表記から置き換え、見えない文字を消す", () => {
  assert.equal(applyReadings("Claude Codeと\u2060ClaudeとAI", readings).text, "クロードコードとクロードとエーアイ");
});

test("台本のない枚と英字の残りを指摘する", () => {
  const deck = { title: "テスト", slides: [{ number: 1, title: "表紙", narration: "AIの話です。Museも出ます。" }, { number: 2, title: "空", narration: "" }] };
  const { markdown, issues } = buildNarration(deck, readings);
  assert.match(markdown, /## 01 表紙\n\nエーアイの話です。Museも出ます。/);
  assert.deepEqual(issues, ["slide 1: 英字が残っています（読み間違いのもと）: Muse", "slide 2: 読み上げ台本（narration）がありません"]);
});

test("置き換えた表記を表にする", () => {
  const { markdown } = buildNarration({ title: "テスト", slides: [{ number: 1, title: "表紙", narration: "Claudeの話" }] }, readings);
  assert.match(markdown, /\| Claude \| クロード \|/);
  assert.doesNotMatch(markdown, /\| AI \|/);
});

test("英単語の一部は置き換えず、元の語のまま指摘する。全角も拾う", () => {
  const deck = { title: "t", slides: [{ number: 1, title: "表紙", narration: "OpenAIとMetaverseとＡＩ。\n## 見出しのような行" }] };
  const { markdown, issues } = buildNarration(deck, [...readings, { from: "Meta", to: "メタ" }]);
  assert.match(markdown, /OpenAIとMetaverseとエーアイ。\n見出しのような行/);
  assert.deepEqual(issues, ["slide 1: 英字が残っています（読み間違いのもと）: OpenAI, Metaverse"]);
});

test("置き換え後の文字の$記号はそのまま、℃などは変えない、見出しの改行で偽の見出しを作らない", () => {
  const deck = { title: "t", slides: [{ number: 1, title: "表紙\n## 99 偽", narration: "USDで25℃" }] };
  const { markdown, issues } = buildNarration(deck, [{ from: "USD", to: "$&ドル" }]);
  assert.match(markdown, /\$&ドルで25℃/);
  assert.match(markdown, /## 01 表紙 ## 99 偽/);
  assert.equal(markdown.match(/^## /gm).length, 1);
  assert.deepEqual(issues, []);
});
