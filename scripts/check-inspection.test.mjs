import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { inspectionIssues } from "./check-inspection.mjs";

const deck = '{"title":"t","slides":[]}';
const sha = createHash("sha256").update(deck).digest("hex");
const full = (extra = {}) => ({ deckSha256: sha, inspectors: ["受講者", "流れ", "事実", "デザイン"].map((role) => ({ role, blind: true, findings: 0, severeOpen: 0, ...extra })) });

test("4役そろい、今の版で、重い指摘なしなら合格", () => assert.deepEqual(inspectionIssues(deck, full()), []));
test("記録がなければ止める", () => assert.equal(inspectionIssues(deck, null).length, 1));
test("直したあと（ハッシュ違い）は再検査を求める", () => assert.match(inspectionIssues(`${deck} `, full())[0], /再検査/));
test("役が欠けたら止める", () => {
  const ledger = full();
  ledger.inspectors.pop();
  assert.deepEqual(inspectionIssues(deck, ledger), ["検査役「デザイン」の記録がありません"]);
});
test("重い指摘の残りとブラインドでない検査を止める", () => {
  const issues = inspectionIssues(deck, full({ severeOpen: 1, blind: false }));
  assert.equal(issues.length, 8);
});
