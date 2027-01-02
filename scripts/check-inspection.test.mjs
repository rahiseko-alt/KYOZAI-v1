import assert from "node:assert/strict";
import test from "node:test";
import { inspectionIssues, screenSha256 } from "./check-inspection.mjs";

const deck = '{"title":"t","slides":[{"number":1,"title":"a","speakerNotes":"x"}]}';
const sha = screenSha256(deck);
const full = (extra = {}) => ({ screenSha256: sha, inspectors: ["受講者", "流れ", "事実", "デザイン"].map((role) => ({ role, blind: true, findings: 0, severeOpen: 0, ...extra })) });

test("4役そろい、今の版で、重い指摘なしなら合格", () => assert.deepEqual(inspectionIssues(deck, full()), []));
test("記録がなければ止める", () => assert.equal(inspectionIssues(deck, null).length, 1));
test("画面の文言を直したら再検査を求める", () => assert.match(inspectionIssues(deck.replace('"a"', '"b"'), full())[0], /再検査/));
test("台本や読み上げだけの変更では再検査にしない", () => assert.deepEqual(inspectionIssues(deck.replace('"x"', '"y","narration":"z"'), full()), []));
test("severeOpen の書き忘れや文字列は止める", () => assert.equal(inspectionIssues(deck, full({ severeOpen: "2件" })).length, 4));
test("役が欠けたら止める", () => {
  const ledger = full();
  ledger.inspectors.pop();
  assert.deepEqual(inspectionIssues(deck, ledger), ["検査役「デザイン」の記録がありません"]);
});
test("重い指摘の残りとブラインドでない検査を止める", () => {
  const issues = inspectionIssues(deck, full({ severeOpen: 1, blind: false }));
  assert.equal(issues.length, 8);
});
