# KYOZAI 1枚版（shellのないAI用）

このファイルは `node scripts/build-chat-bundle.mjs` で作った写し。手で直さず、正本を直して作り直す。
shellのない環境では、textlint とHTML描画のスクリプトは使えない。校正は点検表の「機械検査の代わり」まで含めてAIが行い、報告に「textlint未実行」と書く。

---

<!-- 正本: START-HERE.md -->

# START HERE｜講座スライドを作るAIへ

このリポジトリを取得したAIが、講座スライドを作るときに最初に読む1枚。
ここに書いた順番で、`.agents/skills/` のSkillを使う。

講師は非エンジニアで、コマンドを自分では実行できない。この手順書のコマンドは、すべてAIが自分で実行する。講師にコマンドの実行や環境の準備を頼まない。

開発（アプリ、Gate、Cloudflare、CI）の決まりは `AGENTS.md` にある。スライドを作るだけなら、`AGENTS.md` のGateや開発手順は読まなくてよく、守る必要もない。秘密情報と第三者の個人情報を扱わない決まりだけは、スライド作りでも守る。

## 1. 環境を確かめる

shellのある環境では、最初に `bash scripts/setup-render-env.sh` を実行する（Claude Codeでは会話の始まりに自動で走る）。描画に要るものがそろい、そろっていれば数秒で終わる。

| 確かめること | ある場合 | ない場合 |
|---|---|---|
| shell と Node 22 | `scripts/` と `tools/proofread` を使う | `bundle/kyozai-chat.md` だけに従う |
| 画像生成ツール | kyozai-slide の Step 8 で1枚ずつ画像にする。文字の正確さを優先するなら、HTMLに描画してイラストだけを画像にする（6章） | `scripts/render-deck-html.mjs` でHTMLに描画する |
| ファイルを書ける場所 | `outputs/` に書く | 成果物をチャットに出す |

## 2. 工程

止まる場所は3つだけ。講座カード、役割表、完成したスライドを講師に見せるとき。

| 順 | 工程 | 使うもの | 止まるか |
|---|---|---|---|
| 1 | 壁打ち | `kyozai-hearing` で講座カードを作る | 講師の「OK」まで止まる |
| 2 | 中身を作る | `kyozai-slide` の Step 1〜5。講座カードを台本・資料として読む。最初に全枚の役割表を作り、全体の流れを講師と固める | 役割表で講師の了承を待つ |
| 3 | 素材を選ぶ | `assets/packs/kyozai-standard/manifest.json` から、各スライドのアイコンを3つまで選ぶ | 止まらない |
| 4 | 校正 | `kyozai-proofread` | 指摘が残る間は次へ進まない |
| 5 | 凍結と描画 | `kyozai-slide` の Step 6〜10。画像生成がなければHTML描画。HTML描画では続けて `scripts/check-deck-render.mjs` を実行し、全枚を目で見る | 指摘が残る間は次へ進まない |
| 6 | 検査する | `kyozai-inspect`。役割ごとに1名の検査役が、ブラインドで全枚の画像を見る。`scripts/check-inspection.mjs` が合格するまで直す | 重い指摘が残る間は次へ進まない |
| 7 | 見せる | 全枚の一覧を講師に見せる | 講師の判断を待つ |
| 8 | 直す | `kyozai-revise`。指定されたスライドだけを変え、描画・機械の検査・役割ごとの検査（工程5〜6）をやり直す | 検査に合格するまで見せない |

kyozai-slide は、途中確認を求めないと最後まで進む。工程2では「Step 5 まで進んで止まる」と指示して使う。

### 工程2の最初に作る役割表

kyozai-slide の Step 3（スライドマップ）より前に、全枚の役割表を作って全体の流れを固める。細かい言葉の整合は、流れが固まってから揃える。

| 枚 | 役割（この枚がないと何が分からないか） | 言いたい一言 | 前の枚から受け取るもの | 次の枚へ渡すもの | 使うたとえ |
|---|---|---|---|---|---|

- 話が切り替わる所（例: 前半と後半）には、まとめの枚と「ここから話が変わる」と告げる枚を置く。
- たとえを使うときは、同じ表に「たとえ → 本物」の対応を書き、1つの本物に1つのたとえだけを使う。
- 講師に役割表を見せ、流れの了承を得てから次へ進む。

講師用のカンペや持ち帰り資料が要るときは、完成後に `kyozai-support` を使う。スライドごとの読み上げ音声を作るときは `kyozai-narration` を使う。

## 3. deck-spec.json に足してよい欄

kyozai-slide の deck-spec.json に、次の欄を足してよい。どれも省略できる。

```json
{
  "assets": { "icons": ["target", "users"] },
  "chart": { "type": "bar-compare", "unit": "時間", "caption": "作業時間の比較", "items": [{ "label": "手作業", "value": 6 }, { "label": "AIと分担", "value": 2 }] }
}
```

- `assets.icons` は manifest の `id` だけを書く。1枚3つまで。manifest の `layoutFit` にあるものを優先する。
- `chart` は `focus` か `evidence` で使い、項目は2〜5個、`value` は数値で書く。画面では `bullets` の代わりに出る。
- `chart` は出典のある数字だけに使う。出典のない数字でグラフを作らない。
- `section` に章の名前を書くと、左上に出る。
- `narration` に、その枚の読み上げ台本を書ける（画面には出ない。`kyozai-narration`）。講座だけの読み方は、deck-spec.json の一番上に `narrationReadings` で足す。
- HTML描画で1行に収まる見出しは、全角22字くらいまで。アイコンを3つ置くと18字くらいまでになる。表紙は字が大きいので、アイコンを置くと10字くらいまで。
- イラストのある `focus` の `keyMessage` は、左の列に入るので1行10〜12字くらい。長いと折れて、検査が「短い切れ端」を知らせる。

### 図（HTML描画だけ）

`diagram` を書くと、箇条書きの代わりに図を描く。図を使うスライドの `bullets` は空にし、`layoutFamily` は内容に近い型（流れなら `sequence`、それ以外は `focus`）を書く。図の中の言葉も、校正してから凍結する。

| type | 使う場面 | 要素の数 |
|---|---|---|
| `loop` | 4つの動作を繰り返す | `steps` 4つ（`label`、`note`、`icon`）。抜ける条件は `exit`（`when`、`then`）、横の補足は `notes` 3行まで |
| `cards` | 3つの役割を分担する | `items` 3つ（`title`、`tag`、`text`、`noteTitle`、`note`、`icon`） |
| `branch` | 結果で次の動きが分かれる | `start`、`icon`、`cases` 3つ（`when`、`then`、`note`） |
| `stairs` | 段が上がるほど足すものが増える | `columns` 3つ（`title`、`note`、`items` 1〜3個） |
| `table` | 比べる、年表、対応表 | `header` 2〜6列、`rows` 1〜6行（各行は `header` と同じ数）。列幅は `widths`（合計1120）、行の高さは `rowHeight`、強調する列は `highlight`（左から0、1、2…と数える）。◯△✖は大きく描く |
| `numbers` | 大きな数字を見せる | `items` 3〜5個（`value`、`label`、`note`）。`value` は「1,000万」「1位」のように短く |
| `layers` | 下から積み上がる層 | `layers` 2〜4個（`name`、`tag`、`text`、`note`）。下の層から書く。強調する層は `highlight` |

図の下に1行だけ言い添えたいときは、スライドの `callout` に書く（青い太字で出る）。`footnote` は画面の下端に小さく出るが、出典や但し書きには使わない（検査で止まる）。

文字数の目安は、`label`・`when`・`title` が6字、`note`・`text` が10字、`then` が3字まで。超えて枠に入らないときは検査が知らせるので、言葉を短くする。

```json
{ "diagram": { "type": "branch", "caption": "味見の結果による分かれ道", "start": "味見する", "icon": "search", "cases": [{ "when": "ちょうど良い", "then": "止まる", "note": "そのまま完成" }, { "when": "少し薄い", "then": "直す", "note": "塩を少し足す" }, { "when": "決められない", "then": "聞く", "note": "材料がない時など" }] } }
```

### イラスト（HTML描画だけ）

`assets.illustration` に画像を1枚置ける。型は `cover`、`focus`、`evidence`、`action` だけで、図とは一緒に使わない。横長の3:2（例: 1200×800）で作ると、表示の枠に合う。表紙では、アイコンと一緒に使わない。作り方は6章に従う。

```json
{ "assets": { "illustration": { "file": "illustrations/slide-12.png", "alt": "辛すぎるカレーを前に困る人" } } }
```

## 4. コマンド（shellがある環境）

コマンドは、すべてこのリポジトリの一番上のフォルダで実行する。deck-spec.json の全体の見本は `templates/example-deck-spec.json` にある。

```bash
# 描画・検査・校正に要るものをそろえる（Claude Codeでは会話の始まりに自動で走る）
bash scripts/setup-render-env.sh

# 表示文言と台本を書き出し、行の長さを検査する
node scripts/export-deck-text.mjs outputs/drafts/{job_id}/deck-spec.json outputs/drafts/{job_id}/proofread/deck-text.md

# textlint で校正する
pnpm --dir tools/proofread exec textlint --config .textlintrc.json "$PWD/outputs/drafts/{job_id}/proofread/deck-text.md"

# 画像生成がない環境で、HTMLに描画する
node scripts/render-deck-html.mjs outputs/drafts/{job_id}/deck-spec.json outputs/drafts/{job_id}/slides.html

# 描画した結果を実ブラウザで検査し、PNGとPDFを書き出す（はみ出し、文言の抜け、変な改行、見えない文字、画面の出典、PDFのページ数のずれがあれば終了コード2。文字を縮めず、言葉を短くして直す）
node scripts/check-deck-render.mjs outputs/drafts/{job_id}/deck-spec.json outputs/drafts/{job_id}/slides.html outputs/drafts/{job_id}/images

# 役割ごとの検査（kyozai-inspect）の記録が、今の版のものかを確かめる
node scripts/check-inspection.mjs outputs/drafts/{job_id}/deck-spec.json

# 読み上げ台本を1つのファイルに書き出す（kyozai-narration）
node scripts/export-narration.mjs outputs/drafts/{job_id}/deck-spec.json outputs/drafts/{job_id}/narration.md
```

描画の前に、deck-spec.json の形を `shared/schemas/kyozai-render-deck.schema.json` で確かめる（欄の綴り間違いや使えない型は、描画せずに止まる）。`render-deck-html.mjs` が描画の前に自動で確かめる。描画せずに確かめるときは `node scripts/validate-deck.mjs <deck-spec.json>`。

校正（textlint）の指摘のうち、`info` は参考。`error` と `warning` が0件になるまで直す。読み上げ台本（`narration`）も書き出しに入るので、同じく校正する。

描画と検査に要るもの（依存、日本語フォント、Chromium）は、次の1コマンドでそろう。Claude Code では会話が始まるたびに自動で走る。ほかのAIは、作業の最初に自分で実行する。描画と検査の道具も、足りないものがあれば自分でこれを実行してからやり直す。

```bash
bash scripts/setup-render-env.sh
```

Chromiumは、環境変数 `KYOZAI_CHROME`、前に見つけたもの、Playwright公式の手順、手元にあるChromium、npmの配布パッケージ（`@sparticuz/chromium`）の順に探す。見つけたパスは `.kyozai/env.json` に残り、描画の検査が自動で使うので、`KYOZAI_CHROME` を毎回付けなくてよい。

このコマンドは、コミット前の自動検査（Lefthook、`lefthook.yml`）もリポジトリに入れる。スキル、手順書、描画の道具、deck-spec.json を変えてコミットすると、形と一致の検査が走る。Claude Code でこのリポジトリを使うときは、直したスライドの描画と役割ごとの検査が済むまで、完了できない（`.claude/hooks/slide-stop-check.mjs`）。

改行は、ブラウザが日本語の文節で折る（`word-break: auto-phrase`）。見出しに見えない文字を入れて折る位置を変えない。

## 5. 守ること

- 講座カードと講師の言葉にない事実・数字を足さない。
- 1回に1問だけ聞く。講師が決めることを先回りして決めない。
- 素材は `assets/packs/` にあるものだけを使う。出所のわからない画像を使わない。
- 講座固有の資料、受講者の名前、生成した画像をこのリポジトリにコミットしない。
- 実行していない検査を「確認済み」と書かない。
- 言い切れない事、但し書き、講師の見方は画面に書かず `speakerNotes` へ書く。出典はdeck-spec.jsonと同じフォルダの `source/出典.md` に書き、画面（`footnote` を含む）に出さない。描画の検査が、画面の「出典：」「※」「URL」を止める。受講者に開いてもらうURLを画面に出すときだけ、その枚に `"allowUrl": true` を書く。

## 6. イラストの作り方

文字はHTMLが描き、画像生成には絵だけを描かせる。1つの講座の絵は、全枚を同じ道具と同じモデルで作る。道具は Google Flow を第一候補にする。

1. 文言を凍結した後に作る。絵が理解を助けるスライドだけを選び、全枚には入れない。
2. 最初に基準の絵を1枚作り、講師に見せて絵柄を決める。
3. 2枚目からは、基準の絵を参照画像として渡す。次の共通の指示も毎回そのまま付ける。

   ```text
   シンプルな線画。線は黒、強調は青 #075AC8、面は薄いグレー #F2F2F2。背景は透過。
   文字、数字、ロゴ、透かしを入れない。描くのは1つの場面だけ。余白を広く取る。
   ```

4. PNGで保存し、`deck-spec.json` と同じフォルダの中の `illustrations/` に置く。大きさは次でそろえる（横長3:2、1200×800）。

   ```bash
   node scripts/fit-illustration.mjs outputs/drafts/{job_id}/illustrations/slide-04.png 受け取った画像.png
   ```
5. 絵に文字が混ざっていないか、絵柄がそろっているか、スライドの主張と合っているかを目で見る。合わない絵だけを作り直す。

Google Flow で作った絵は、縮小版ではなく全解像度で取り込む。

- 一番よいのは、講師がFlowのダウンロードボタンで保存した画像を受け取ること。
- ブラウザを操作して取るときは、画面の画像のアドレス（`img` の `src`）の末尾にある `=s512-rw` のような大きさの指定を `=s0` に替えて開くと、元の大きさ（例: 2496×1664）で表示される。ファイルとして持ち出せないときは、それを画面いっぱいに表示して上から順に拡大写真を撮り、次でつなぐ（重なった画素数を `--overlap` に書く）。

  ```bash
  node scripts/fit-illustration.mjs outputs/drafts/{job_id}/illustrations/slide-04.png 上.png 下.png --overlap 100
  ```

- 画面の小さな縮小版をそのまま使わない。線がつぶれて、スライドで粗く見える。

Google Flow の操作にはGoogleアカウントへのログインが要る。ブラウザを操作できないAIは、各枚の指示文を一覧にして講師へ渡し、できた画像を受け取って配置する。実在の作品やキャラクターに似せない。

## 7. 納品のしかた

1. 機械の検査（`check-deck-render.mjs`）と役割ごとの検査（`check-inspection.mjs`）が両方合格した版だけを渡す。HTML描画で渡すものは、`images/slides.pdf`（名前を付け直す）と、求められたときの各枚のPNG、読み上げ台本（作ったとき）。
2. PDFのファイル名に枚数を入れる（例: `講座名_全17枚.pdf`）。枚数が変わったら名前も変える。
3. 前の版は消さずに、同じ講座のフォルダの `archive/` へ移し、どれが最新かを講師に伝える。
4. 渡す前に、PDFのページ数がdeck-spec.jsonの枚数と合うことを確かめる（`check-deck-render.mjs` が確かめる）。

## 8. 講座で使う版を固定するとき

講座の作業で使う版は、コミット番号で固定する。今の固定版は `a8868d1`（2027年1月2日）。`dd2a614` はイラスト・表・数字・層の図が使えない。固定した版を変えるときは、講師に新しいコミット番号を伝える。

---

<!-- 正本: .agents/skills/kyozai-hearing/SKILL.md -->

# KYOZAI Hearing

KYOZAI Hearingは、講師の頭の中にある講座のイメージを、AIが1問ずつ聞いて言葉にするSkill。
スライドを作る前に使う。ここで固めずにスライドを作ると、修正の往復が増える。

## 絶対ルール

1. **1回に1問だけ聞く。** 複数の質問をまとめて出さない。
2. **答えを先回りしない。** AIが内容を考えて埋めない。講師の言葉を講座カードに残す。
3. **選べる問いは選択肢を出す。** 自由に答える問いは、例を1つだけ添える。
4. **講師が「OK」と言うまで kyozai-slide へ進まない。**
5. **わからない項目は「未定」と書く。** 推測で埋めない。

## 聞く順番

| 順 | 聞くこと | 講座カードの欄 | analysisとの対応 |
|---|---|---|---|
| 1 | 誰に向けた講座か（AIの経験、仕事、人数） | 対象者 | targetAudience |
| 2 | その人たちは今、何に困っているか | 受講前の困りごと | problem |
| 3 | 受講後に何ができるようになってほしいか（行動で） | 到達点 | outcome |
| 4 | 1つだけ持ち帰るなら何か | 中核の主張 | coreClaim |
| 5 | 講座の種類（下の表から1つ） | 講座の型 | slide_mapの配分 |
| 6 | 講座の長さ（分）と、話す時間・操作する時間の割合 | 時間 | script_timing |
| 7 | 実際にやって見せる・やらせる場面はどこか | 体験 | examples |
| 8 | 終わった直後に受講者にしてほしい1つの行動 | 最後の行動 | finalAction |

### 講座の型

| 型 | 向いている講座 | 配分の目安（自分ごと化／全体像／理解／体験／行動） |
|---|---|---|
| ハンズオン | ツールを触って覚える | 1／1／2／5／1 |
| 解説 | 考え方・仕組みを理解する | 2／2／4／1／1 |
| 事例 | 使い方の例を見て真似する | 2／1／2／4／1 |
| 比較 | 道具や方法を選ぶ | 1／2／4／2／1 |

配分は10枚のときの枚数の目安。講座の長さで増減する。

## 出力

`outputs/drafts/{job_id}/hearing/course-card.md` に書く。

```markdown
# 講座カード
- 講座名: （仮でよい）
- 対象者:
- 受講前の困りごと:
- 到達点（行動で）:
- 中核の主張（1つ）:
- 講座の型: ハンズオン / 解説 / 事例 / 比較
- 時間: 分（話す 割・操作する 割）
- 体験の場面:
- 最後の行動:
- 未定の項目:
```

講座カードを講師に見せ、「OK」をもらってから kyozai-slide へ渡す。
kyozai-slide では、講座カードを「台本・資料」の代わりとして読み、Step 1〜3 の素材にする。
講座の型は Step 3 のスライドマップで枚数配分に使う。

---

<!-- 正本: .agents/skills/kyozai-slide/SKILL.md -->

# KYOZAI Slide

KYOZAI Slideは、台本や文字起こしを、講師がそのまま使える教材スライドへ変換する正本Skill。内容設計を先に完了し、画像生成は必ず最後のビジュアル制作工程に置く。

旧 `teaching-slide-package` は移行元。新規実装と今後の拡張はこの `kyozai-slide` を正本として扱う。

## APPとのデザイン同一性

標準デザインの機械可読な正本は`references/kyozai-design-profile.json`
（`kyozai-standard@1.0.0`）とする。リポジトリ内ではAPP配布用の
`shared/kyozai-design-profile.json`と同一でなければならない。

KYOZAI Skillと公開APPは、生成手段が異なっても次を共通にする。

1. `deck-spec.json`へ`designProfile: "kyozai-standard@1.0.0"`を記録する。
2. 各スライドへ`layoutFamily`を記録する。値は`cover`、`focus`、`compare`、`sequence`、`evidence`、`checklist`、`action`だけを使う。
   `labels`も記録し、比較では「現状/改善後」「誤り/正しい対応」のような内容固有の2ラベルを入れる。
3. 先頭は`cover`、末尾は`action`にする。
4. 本文は内容の情報構造からlayout familyを選び、同じfamilyを3枚連続させない。
5. 色、書体、余白、タイトル線、文字密度、講師ノートを画面外へ置く規則は共通profileを優先する。
6. APPで作った同じ`deck-spec`をSkillへ渡した場合、文言とlayout familyを変えずに画像化する。
7. Skillで作った`deck-spec`をAPPへ渡した場合も、同じprofileとlayout familyで表示できる構造にする。

参考デザインが明示された案件では`kyozai-design`のprofileを使えるが、標準profileを暗黙に別配色へ
変更しない。profileを変えた場合は、profile IDと変更理由を成果物へ残す。

## KYOZAI出力ライフサイクル

生成物は下書きと清書を必ず分ける。SaaS化を前提に、ローカルパスは将来のオブジェクトストレージ構成の開発用アダプタとして扱う。

```text
outputs/
├─ drafts/{job_id}/        # 作業途中。安全に消せる
├─ final/{job_id}/         # 清書・納品物。勝手に消さない
├─ attachments/{job_id}/   # ユーザー添付の原本と正規化ファイル。勝手に消さない
├─ tmp/{job_id}/           # 一時レンダリング等。安全に消せる
└─ cache/{source_hash}/    # 再取得可能なキャッシュ。安全に消せる
```

ルール:

1. 試行錯誤、失敗画像、途中JSON、レンダリング確認PNGは `outputs/drafts/{job_id}/` または `outputs/tmp/{job_id}/` に置く。
2. ユーザーへ渡す最終版だけを `outputs/final/{job_id}/` に置く。
3. 添付画像、PDF、PPTX、音声、動画、テンプレート参照は `outputs/attachments/{job_id}/originals/` に原本保存し、上書きしない。
4. 変換済み添付は `outputs/attachments/{job_id}/normalized/` に置く。
5. 最終ZIPは `outputs/final/{job_id}/package.zip` に作る。
6. `outputs/drafts/`、`outputs/tmp/`、`outputs/cache/` は安全に削除できる前提で作る。
7. `outputs/final/` と `outputs/attachments/` はユーザーの明示なしに削除しない。

各ジョブには `manifest.json` を置き、`job_id`、元URL、添付ファイル、生成物、清書への昇格対象を記録する。

## URLから完成画像までの標準直通フロー

YouTube URLが入力された場合は、別Skillの存在を探し直さず、このSkill内で次を一続きに実行する。

1. `yt-dlp` で動画メタデータと日本語字幕を取得する。
2. 字幕を時系列の素材として読み、対象者、課題、到達点、中核主張、具体例、最終行動を抽出する。
3. 文字起こし順をそのまま使わず、学習者の理解順へ再構成する。
4. 全スライドのタイトル、表示文言、講師台本、時間、構図を確定し、内容を凍結する。
5. `imagegen` Skillを読み、Codex組み込み `image_gen` で1枚ずつ完成画像を生成する。
6. 全画像を実寸とモンタージュで検証する。
7. ソース、設計、生成プロンプト、画像、検証結果を同じパッケージへ保存してZIP化する。

ユーザーが途中確認を求めていない限り、構成案だけで停止せず、検証済み画像とZIPまで完了する。外部調査を追加するのは、字幕だけでは重大な事実を確認できない場合またはユーザーが明示した場合に限る。URL取得のために `yt-dlp` を使うことを、別Skillの発動と誤認しない。

## 絶対ルール

1. **内容先行**: 台本理解、教材構成、表示内容、講師台本、時間計算を終えるまで画像を生成しない。
2. **1スライド1テーマ**: 1枚に複数の主張を詰め込まない。タイトルはその1枚の結論にする。
3. **素の教材デザインを標準にする**: 白背景、太い黒見出し、青い罫線、黒と青の線画図解を共通の見た目にする。内容に応じて比較、工程、関係図などの構成だけを変える。
4. **構成は内容別**: 共通トークンを、全枚同一レイアウトと取り違えない。比較、工程、階段、円環、関係図など、テーマに最適な構成を選ぶ。
5. **時間は講師台本から計算**: 1分300文字で、各スライドと全体の時間を算出する。
6. **スマホで読める密度**: 16:9の全体表示でもタイトル、数字、主要語が判読できる大きさにする。
7. **画像を見せる依頼には画像で答える**: ローカルパス、PPTX、灰色のプレースホルダーを「チャットに表示した画像」の代わりにしない。
8. **PPTXは明示依頼時のみ**: 目視確認はPNGで行う。PPTXが必要なら、検証済みPNGまたは確定済み設計から最後に組み立てる。
9. **動画を識別できる出力**: 複数動画を連続処理しても混同しないよう、出力フォルダ、ZIP、レポート、画像一覧に開催日または収録日と動画固有slugを含める。
10. **標準配色を固定**: 背景は白、本文は黒、強調は鮮明な青、補助は薄いグレーとする。ロゴや装飾的なブランド表現は、ユーザーが明示した場合だけ追加する。
11. **表紙とCTAを必須化**: 全デッキの先頭に動画固有の表紙、末尾に受講後の具体的行動を示すCTAスライドを必ず入れる。
12. **共通profileを守る**: 標準案件では`references/kyozai-design-profile.json`を読み、配色やlayout familyを独自解釈で置き換えない。

## ワークフロー

### Step 1｜入力を特定する

1. 入力がYouTube URLか、ローカル台本・文字起こしかを判定する。
2. YouTube URLの場合は出力先に `source/` を作り、次の情報を取得する。
   - `yt-dlp --dump-single-json --skip-download <URL>` 相当の動画タイトル、チャンネル、公開日、収録時間、チャプター、元URL
   - `yt-dlp --write-auto-subs --write-subs --sub-langs "ja-orig,ja" --sub-format json3 --skip-download <URL>` 相当の日本語字幕
3. 字幕は手動字幕を優先し、なければ自動字幕を使う。日本語字幕が取得できない場合だけ、利用可能言語、説明欄、音声文字起こしの順で代替経路を検討し、取得できなかった事実を明示する。
4. 複数URLが同じ依頼内にあり、ユーザーが統合を求めた場合は、各URLの出典を保持したまま1つの教材へ統合する。統合指定がなければ動画ごとに分ける。
5. ローカル入力の場合は、指定フォルダと配下フォルダから台本候補の `.md` を列挙する。
6. 同名の `.wav` と `.md` がある場合、内容設計には `.md` を優先する。音声を再文字起こししない。
7. 複数台本がある場合は、ファイル名、題名、文字数を整理して対象を確定する。
8. 対象台本または字幕は要約部分だけでなく、必要な範囲の全文を読む。
9. 参考スライド画像がある場合は先に目視し、デザイントークンだけを抽出する。この時点では新規画像を生成しない。

台本から抽出するもの:

- 対象受講者
- 受講前の悩み
- 受講後にできること
- 中核となる主張
- 主張を支える理由、具体例、ワーク
- 最後に実行させる行動

### Step 2｜教材の背骨を決める

文字起こしの時系列をそのままスライド化しない。重複、脱線、挨拶、質疑応答を整理し、学習者の理解順に再構成する。

推奨する基本の流れ:

1. 自分ごと化: なぜ今この話が必要か
2. 全体像: 何を理解すればよいか
3. 理解: 原理、判断基準、手順
4. 体験: 具体例、比較、ワーク
5. 行動: 明日から何をするか

全体のゴールは「理解した」ではなく、観察可能な行動で書く。

### Step 3｜スライドマップを作る

画像生成より前に、全スライドについて以下を確定する。

| 項目 | 内容 |
|---|---|
| `number` | 連番 |
| `title` | その1枚の結論。原則1行 |
| `theme` | 1つだけ |
| `role` | `introduction`、`overview`、`understanding`、`example`、`practice`、`summary`、`action` |
| `layoutFamily` | 共通profileで定義した7種類 |
| `labels` | 比較見出し。`compare`以外は空配列 |
| `keyMessage` | そのスライドの中核表示文 |
| `bullets` | 画面に出す2〜4個の短文 |
| `speakerNotes` | 講師が話す文章 |

タイトルだけを順番に読んでも、講義の論理が通るようにする。隣接スライドと同じ結論を言い換えただけの重複を残さない。

標準profileでは`layoutFamily`に`cover`、`focus`、`compare`、`sequence`、`evidence`、
`checklist`、`action`を使う。旧値を新規deck-specへ出さない。

スライドマップには次の2枚を必ず含める。

- `cover`: 動画・講座固有の題名と、必要なら短い副題を表示する先頭スライド
- `action`: 受講者が講義後に実行する具体的な1アクションを中心にした最終スライド。「ありがとうございました」だけで終えない

### Step 4｜表示内容と講師台本を書く

表示内容:

- タイトルは原則1行
- 本文は要点だけに絞り、台本全文を載せない
- 強調する数字、対比、順序を視覚化する
- 長文段落を置かない
- 図に不要な装飾や説明文を足さない

講師台本:

- スライドに書いていない理由、例、つなぎを話す
- 表示内容を読み上げるだけにしない
- 1枚の中で次のテーマへ脱線しない
- 教材として再利用できる自然な話し言葉にする

### Step 5｜時間を計算する

講師台本の本文文字数を数える。メタデータ、見出し記号、時間表示は除外し、日本語の句読点は文字数に含める。

```text
duration_minutes = script_characters / 300
duration_seconds = round(script_characters / 300 * 60)
```

各スライドに以下を記録する。

```text
文字数: 205字
目安時間: 0:41
```

全体時間は各スライドの文字数合計から同じ式で計算する。平均時間だけで済ませず、各スライドの実数を出す。ワーク、質疑、操作待ちの時間は台本時間と分け、含める場合は別項目で明示する。

### Step 6｜内容を凍結して検証する

画像生成へ進む前に、次をすべて満たすこと。

- [ ] 1枚につき主張は1つ
- [ ] 全タイトルが重複していない
- [ ] タイトル列だけで講義の流れが通る
- [ ] 対象受講者と到達点が明確
- [ ] 表示内容と講師台本が矛盾しない
- [ ] 各台本の文字数と時間が計算済み
- [ ] 最終スライドが具体的な行動で終わる
- [ ] 画像に入れる文言が確定済み

1項目でも未完了なら画像を生成しない。

### Step 7｜デザイントークンを確定する

参考画像がある場合は、その画像から以下を抽出して全枚で固定する。

- アスペクト比と画像サイズ
- 背景色、主色、本文色、補助色、罫線色
- 日本語書体の系統と太さ
- タイトル位置、タイトル下線、外側余白
- アイコンの線幅、塗り、角の扱い
- 強調ラベル、番号、矢印の形

参考画像がない場合の教材用デフォルト:

```text
ratio: 16:9
canvas: 1672 x 941
background: #FFFFFF on every slide, including cover and CTA
primary: #075AC8
text: #0A0A0A
secondary-background: #F2F2F2
border: #929292
type: bold modern Japanese gothic sans-serif
title: very large bold black headline at top; keep to one line when possible
title-rule: thin vivid-blue horizontal rule directly below the headline
graphics: simple black-and-blue line icons, arrows, number circles, checkmarks
layout: select comparison, flow, timeline, staircase, Venn, funnel, calculation, or focus according to content
logo: none by default; add only when explicitly requested
radius: modest; do not card every item
```

**全動画で統一するのは、白・黒・青の視覚言語と読みやすさである。各スライドの情報配置は内容に合わせて変える。**

### シリーズの統一基準

動画が変わっても、次を標準として統一する。

- 純白 `#FFFFFF` の背景
- 太く大きな黒い結論型タイトル
- タイトル直下の細い青線
- 強調色 `#075AC8`
- 本文色 `#0A0A0A`
- 補助面 `#F2F2F2`、罫線 `#929292`
- 太い日本語ゴシック
- 黒と青の単純な線画アイコン
- 青い番号円、矢印、チェック、見出し帯
- 1スライド1テーマ
- スマホ全体表示で読める文字量
- 表紙と具体的なCTA

動画やスライド内容に応じて変えるのは、情報構造だけとする。

- 比較なら左右比較
- 手順なら横フローまたは階段
- 因果なら矢印
- 関係ならベン図または接続図
- 数値なら大きな数字と計算式
- 対象者なら人物と属性の対応
- 絞り込みならファネル
- 行動なら1つのCTA

配色テーマ、アートディレクション、写真処理、装飾モチーフを毎回設計しない。動画の識別は表紙タイトルと出力名で行う。

標準profileのlayout definitionを、APPとSkillで共通の具体構図として使う。標準profileを使う場合、
同じfamilyを別の構図へ置き換えない。次の旧構成例は、参考デザインから別profileを明示作成する
案件でのみ候補として扱う。

別profileでの構成例:

- 二者比較: 左右比較、Before/After
- 手順: 横フロー、縦階段、タイムライン
- 因果: 原因から結果への矢印
- 循環: 円環、改善ループ
- 共通領域: ベン図
- 優先順位: ピラミッド、絞り込み
- 関係者: ステークホルダーマップ
- 数値効果: 大きな数値と計算式
- 単一概念: 中央の大図解と短い定義

## Codex ImageGenへのHandoff（スライド画像生成）

画像生成は外部APIアダプターを設計せず、Codexの組み込み `image_gen` を直接使う。画像生成前に `imagegen` スキルを読み、その組み込みツール経路に従う。CLI/APIフォールバックへ切り替えない。

1. 参考画像がローカルにある場合は、まず `view_image` で目視する。
2. 参考画像は編集対象ではなく、配色、タイポグラフィ、線、余白、情報密度の参照として扱う。
3. 各スライドは別々の `image_gen` 呼び出しで生成する。異なるテーマを1回の複数候補生成で代用しない。
4. 各呼び出しへ、共通デザイントークンと当該スライドだけの確定仕様を渡す。
5. 実際に渡した全プロンプトを `image-prompts.json` へスライド番号と対応づけて保存する。
6. 組み込み出力を最終パッケージの `images/cover.png`、`images/slide-NN.png`、`images/action.png` へコピーし、生成画像を既定保存先だけに残さない。
7. ユーザーがチャット表示を求めた画像は、`generatedImage(result)` で実画像として返す。ローカルパスだけを表示結果にしない。
8. 日本語の誤字、余計な文字、構成崩れがあれば、その画像だけを対象に1変更ずつ再生成する。

このHandoffは画像生成手段だけをCodexへ置き換える。内容先行、画像は最終ビジュアル工程、共通トークン、内容別構成、全画像検証という絶対ルールは変更しない。

### Step 8｜画像を最終ビジュアル工程で生成する

Step 1〜7が完了してから、Codex組み込み `image_gen` を使って1枚ずつPNGを作る。

画像生成プロンプトには必ず含める:

- 共通デザイントークン
- 当該スライドの確定タイトル
- 画面に表示する確定文言
- 図の要素数と位置関係
- 内容に適したレイアウト
- 16:9と統一画像サイズ
- 日本語文字を正確に描く指示
- 余計な文章、ロゴ、透かしを追加しない指示

組み込み `image_gen` 用のプロンプトは、次の順で組み立てる。

```text
Use case: productivity-visual / scientific-educational
Asset type: Japanese teaching slide
Primary request: 確定済みの1スライドを完成画像として描画
Reference image: デザイントークンのみ参照
Text (verbatim): タイトルと表示文言を引用符付きで列挙
Composition: layoutで確定した要素数、位置、関係
Color palette: 共通トークンのHEX値
Typography: 太い日本語ゴシック、スマホ全体表示でも読める大きさ
Constraints: 16:9、1スライド1テーマ、余白確保、文字切れなし
Avoid: 余計な文字、ロゴ、透かし、写真調背景、装飾優先、同一構成の反復
```

参考画像を使う場合は、ローカルファイルを `referenced_image_paths` に渡す。新規生成なので `num_last_images_to_include` と同時に使わない。

禁止:

- 台本理解前の画像先行
- 画像を見てから主張を後付け
- 全スライドへ同じ2カラム構成を強制
- 装飾写真を主役にして教材内容を弱める
- 画像生成AIが勝手に作った文言を採用
- 文字が確定していない状態での一括生成
- 前回デッキを複製し、文字、写真、色だけを差し替える
- 内容を読む前にテーマ、配色、表紙構図を決める
- 別動画で同じ表紙構図、CTA構図、署名的モチーフを再使用する
- 違って見せることだけを目的に書体や装飾を変更する
- 1動画内に無関係なアートディレクションを混在させる
- 雰囲気だけのストック写真、AIロボット、AI脳、回路、青い発光、グラデーション球を使う
- 24pt相当未満へ文字を縮めて情報を詰め込む
- 色だけで正誤、分類、警告、順序を表す
- コントラスト未検証の文字を写真へ直接重ねる

### Step 9｜全画像を検証する

1. 全画像を同じ解像度へ統一する。
2. 各画像を実寸で開き、タイトル、本文、数字、日本語の崩れを確認する。
3. 全枚のモンタージュを作り、講義全体の統一感とレイアウトの単調さを確認する。
4. 白紙、破損、極端に小さい文字、切れ、重なりがないことを確認する。
5. 参考画像から抽出した色、線、余白、書体のルールが全枚で維持されていることを確認する。
6. 通常文字4.5:1以上、大きな文字3:1以上のコントラストを確認する。
7. 色を消しても、ラベル、形、位置、線種から意味が通ることを確認する。
8. 25%縮小表示とスマートフォン全体表示で、タイトルと視覚的主役を即座に識別できることを確認する。
9. 同一レイアウトの3枚連続使用とLayout Family不足を検出する。
10. 全枚モンタージュで、白・黒・青の統一感と同一レイアウトの過剰反復がないことを確認する。
11. 画像数、各画像の幅・高さ、破損・白紙判定、統一解像度、総合PASS/FAILを `image-validation.json` に保存する。

検証に落ちた画像だけを再生成し、内容まで無断で変更しない。

### Step 10｜一式を納品する

作業中は `outputs/drafts/{job_id}/` に保存し、検証に通った清書だけを `outputs/final/{job_id}/` に昇格する。

下書きパッケージ:

```text
outputs/drafts/{job_id}/
├── deck-spec.json
├── deck-content-and-script.txt
├── source-info.json
├── image-prompts.json
├── image-validation.json
├── images/
│   ├── cover.png
│   ├── slide-01.png
│   ├── ...
│   └── action.png
├── source/
│   ├── video.info.json
│   └── video.ja-orig.json3
├── montage.png
└── validation/
    └── image-validation.json
```

清書パッケージ:

```text
outputs/final/{job_id}/
├── slides/
│   ├── cover.png
│   ├── slide-01.png
│   ├── ...
│   └── action.png
├── deck-spec.json
├── deck-content-and-script.txt
├── source-info.json
├── image-prompts.json
├── image-validation.json
├── montage.png
├── manifest.json
└── package.zip
```

`source-info.json` には最低限、動画タイトル、元URLまたは元ファイル、収録時間、処理日、`video-slug` を記録する。表紙タイトルとファイル名の両方から、どの動画の教材か判別できる状態にする。

`deck-content-and-script.txt` には各スライドの以下を人が読める形で入れる。

- 番号
- タイトル
- 表示内容
- 講師台本
- 台本文字数
- 300文字/分換算の時間

`deck-spec.json` は同じ情報を機械処理可能な構造で保持する。`image-prompts.json` は再生成可能なプロンプト、`image-validation.json` は画像検証結果を保持する。PPTXまたはGoogle Slides化はユーザーが明示した場合のみ追加する。

`manifest.json` には `job_id`、source refs、attachments、draft artifacts、final artifacts、検証ステータス、ZIPパスを記録する。最終ZIPには清書だけを入れ、失敗画像、途中生成物、レンダリング確認画像は入れない。

ユーザーが「講師資料」「説明用資料」「カンペ」「事前/事後資料」「A4印刷資料」を求めた場合は、清書済みの `deck-spec.json`、`source-info.json`、スライド画像を `kyozai-support` に渡して講師サポート資料を作る。

## チャット表示のルール

ユーザーが「このチャット画面に画像を出せ」「スマホで見せろ」と指定した場合:

1. 画像生成ツールの実画像出力を、その応答内に表示する。
2. `C:\...\image.png` のようなローカルパスをMarkdown画像として返し、表示できた扱いにしない。
3. PPTXリンクやフォルダリンクだけを返さない。
4. まず1枚の試作を求められた場合は、内容を確定した1枚だけ生成して表示し、勝手に全枚生成へ進まない。

ユーザーが「内容だけ出せ」と指定した場合は、画像やPPTXを作らず、表示内容、講師台本、時間をチャット本文へ直接出す。

## 完了報告

完了時は最低限、以下を伝える。

- スライド枚数
- 台本合計文字数
- 300文字/分換算の合計時間
- 生成画像数と検証結果
- 内容・台本ファイル、画像フォルダ、モンタージュ、ZIPの保存先
- PPTXを作ったか、作っていないか

未検証の項目を「確認済み」と報告しない。

---

<!-- 正本: .agents/skills/kyozai-proofread/SKILL.md -->

# KYOZAI Proofread

KYOZAI Proofreadは、kyozai-slide の Step 4〜5 で書いた表示文言と講師台本を校正する。
内容凍結（Step 6）の前に置き、校正に合格するまで凍結しない。

## 手順

### 1. 書き出す

```bash
node scripts/export-deck-text.mjs outputs/drafts/{job_id}/deck-spec.json outputs/drafts/{job_id}/proofread/deck-text.md
```

このとき、スマホ全体表示で読めない長さの行（タイトル28字、要点40字、箇条30字、比較ラベル10字を超えるもの）が標準エラーに出る。

### 2. 機械で検査する（shellとNodeがある環境）

```bash
pnpm --dir tools/proofread install --frozen-lockfile --ignore-workspace
pnpm --dir tools/proofread exec textlint --config .textlintrc.json "$PWD/outputs/drafts/{job_id}/proofread/deck-text.md"
```

入っているルール:

- `textlint-rule-preset-ja-technical-writing`: 文の長さ、読点の数、同じ助詞の連続、文体（です・ます／である）の混在、冗長表現、二重否定、ら抜き、漢字の連続 など
- `textlint-rule-preset-jtf-style`: 表記の揺れ、かっこや記号の使い方（JTF日本語標準スタイルガイド）
- `textlint-rule-preset-ai-writing`: AIらしい誇張、太字の乱用、コロンでつなぐ書き方

指摘をすべて自動で直さない。`--fix` は表記の揺れだけに使い、意味が変わる指摘は1件ずつ判断する。

### 3. AIの点検表で検査する

textlint では見つからない点を、`references/checklist.md` で1枚ずつ点検し、指摘を表にしてから直す。

### 4. 記録する

`outputs/drafts/{job_id}/proofread/proofread-report.md` に、textlintの指摘件数、点検表の指摘、直した内容、直さなかった理由を書く。
指摘が残っている間は kyozai-slide の Step 6 へ進まない。

## shellがない環境

textlint を動かせない場合は、手順2を飛ばし、点検表の「機械検査の代わり」の項目もAIが見る。
報告には「textlint未実行」と書く。実行していないことを実行済みと書かない。

---

<!-- 正本: .agents/skills/kyozai-proofread/references/checklist.md -->

# 校正の点検表

各スライドの表示文言と講師台本を、上から順に見る。指摘は「スライド番号・場所・原文・直し案・理由」の表にする。

## 文章の中身

| 点検項目 | 見ること |
|---|---|
| 主語の混在 | 1枚の中で「私たち」「あなた」「AI」「受講者」など主語が入れ替わっていないか。省いた主語が前後で別人になっていないか |
| 読者に合う難しさ | 講座カードの対象者に対して、専門用語が説明なしで出ていないか。逆に、大人向けなのに幼い言い方（「〜しちゃおう」「すごーい」など）になっていないか |
| 回りくどさ | 「〜することができる」「〜を行う」「〜という形で」「〜させていただく」など、短く言える言い方 |
| 1枚1主張 | タイトルが結論になっているか。1枚に主張が2つ入っていないか |
| 表示と台本の役割 | 台本が表示文言の読み上げになっていないか。表示文言に台本のような長文が入っていないか |
| 仮置きの文言 | 「ここに一言」「〇〇」「TBD」「（仮）」などが残っていないか |
| 最後のスライド | 「ありがとうございました」だけで終わらず、受講者の具体的な行動で終わっているか |
| 根拠のない数字 | 出典のない数値、「No.1」「必ず」などの断定がないか |

## 見た目に関わる文字

| 点検項目 | 見ること |
|---|---|
| 改行の位置 | 単語や数字の途中、助詞の直前で折れていないか。行頭に句読点や閉じかっこが来ていないか |
| 行の長さ | タイトル28字、要点40字、箇条30字、比較ラベル10字以内か |
| 表記の統一 | 全角と半角、数字（「一つ」と「1つ」）、カタカナ語の表記が全枚でそろっているか |
| 記号 | 「！」「？」「〜」の多用、絵文字、飾りの英語（INNOVATION など）がないか |

## 機械検査の代わり（textlintを動かせない環境だけ）

| 点検項目 | 見ること |
|---|---|
| 文の長さ | 台本の1文が80字を超えていないか |
| 読点 | 1文に読点が4つ以上ないか |
| 同じ助詞 | 1文に同じ助詞（「の」「が」「を」）が続けて出ていないか |
| 文体 | 台本の中で「です・ます」と「だ・である」が混ざっていないか |
| ら抜き・二重否定 | 「見れる」「来れる」、「〜しないわけではない」 |

---

<!-- 正本: .agents/skills/kyozai-revise/SKILL.md -->

# KYOZAI Revise

完成済み教材を上書きせず、新しい検証済み版として局所修正する。自由文を直接生成処理へ渡さず、修正範囲と維持条件を先に機械可読化する。

## 入力

優先順に読む。

1. 現行版の`deck-spec.json`
2. `source-info.json`と根拠参照
3. `design-profile.json`
4. 講師台本、Support資料、画像検証
5. 利用者の修正指示

入力が不足して維持条件を証明できない場合は、finalを変更せず不足項目を返す。

## 手順

1. `references/revision-contract.md`を読む。
2. 修正指示を1個以上の型付きoperationへ分類する。
3. 対象slide、変更可能field、維持するfield、根拠、影響artifactを確定する。
4. `revision-request.json`と`revision-plan.json`をSchemaへ適合させる。
5. 現行finalのhashとversionを記録し、変更先を新しいdraft versionへ固定する。
6. 対象だけを変更し、対象外を前版から引き継ぐ。対象外を再生成しない。
7. 決定論的validatorでbefore、after、planを比較する。
8. 意味・デザインの達成検査を加える。HTML描画の講座では、直した版を描画し直し、`scripts/check-deck-render.mjs`のあとに kyozai-inspect で役割ごとの検査を全員やり直す（1語の修正でも）。`scripts/check-inspection.mjs`が合格したときだけ新versionをfinalへ昇格する。
9. 不合格時は最大2回まで同じscopeで修正し、解消しなければ旧finalを維持する。

Phase 0では、修正契約、差分検査、評価fixture、復元可能なversion計画までを扱う。画像生成APIや公開APPへ接続しない。

## 出力

```text
outputs/drafts/{job_id}/revisions/{revision_id}/
├─ revision-request.json
├─ revision-plan.json
├─ patch.json
├─ impact-report.json
├─ before-after.json
├─ revision-validation.json
└─ retry-log.json
```

既存finalを上書きしない。合格版は新しいversionとして保存し、親versionと復元先をmanifestへ記録する。

## 検証

差分validatorを実行する。

```powershell
node .agents/skills/kyozai-revise/scripts/validate_revision.mjs --before path/to/before.json --after path/to/after.json --plan path/to/revision-plan.json --output path/to/revision-validation.json
```

次をすべて満たすまでfinalへ昇格しない。

- 指示したoperationが達成されている。
- 対象外slideの表示文言と講師台本が一致する。
- 許可されていないfieldが変化していない。
- source参照、slide番号、台本、時間、関連artifactが整合する。
- 復元先versionが存在し、旧finalが保持されている。
- Schemaと必須品質検査が合格している。

## 禁止

- 自由文をscope未確定のまま生成処理へ渡す。
- 「このスライドだけ」で全deckを再生成する。
- 検証失敗版をfinalへ入れる。
- 既存finalを上書き、削除する。
- 画像だけ直して台本、時間、Support資料の影響を無視する。
- 高機能な手動編集UIを前提にする。

---

<!-- 正本: .agents/skills/kyozai-inspect/SKILL.md -->

# KYOZAI Inspect

機械の検査（`scripts/check-deck-render.mjs`）は、はみ出しや文言の抜けしか見られない。
初心者がどこで詰まるか、話の筋が通るか、事実が正しいかは、このSkillで人の目の代わりに確かめる。

## いつ使うか

- 初めて全枚を描画したあと、講師に見せる前。
- 直したあと毎回。1語だけの修正でも、直した版で全員をやり直す。前の版の結果は使い回さない。
- 機械の検査が0件になってから始める。

## 検査役（役割ごとに1名）

| 役割 | 見ること | 渡すもの |
|---|---|---|
| 受講者役 | 講座カードの対象者になりきり、初見でどこで詰まるか、何が分からないまま残るか | 全枚のPNGだけ |
| 流れの検査役 | 全体の筋、前の枚から次の枚へのつなぎ、重複、わざと繰り返すべき所、厚くすべき所 | 全枚のPNGだけ |
| 事実の検査役 | 数字・日付・名前が出典と合うか、言い切りすぎていないか | 全枚のPNGと出典ファイル |
| デザインの検査役 | 読めない大きさ、変な改行、揃わない配置、絵と主張のずれ | 全枚のPNGだけ |

受講者役は、講座カードの対象者から選ぶ。対象者が複数なら、立場の違う人を1名ずつ足す。同じ役でも人によって詰まる所が違うので、前回と同じ人物を使い回さない。

| 対象者の例 | 受講者役の人物像の例 |
|---|---|
| 小さな店の店主 | 40代、飲食店を1人で回す、パソコンは会計ソフトだけ |
| 事務職 | 30代、ExcelとメールはできるがAIは触ったことがない |
| 経営者 | 50代、部下に任せたいが中身を知らない、結論を急ぐ |
| 学生 | 20歳、スマホは得意、仕事の場面が想像しにくい |
| シニア | 70代、新しい言葉が苦手、字が小さいと読めない |

## ブラインド

検査役には、会話の流れ、deck-spec.json、作った側の意図を渡さない。受講者役と流れ・デザインの検査役には、画像だけを渡す。
作った本人（このSkillを動かしているAI）は検査役を兼ねない。サブエージェントを使えるときは役割ごとに別のサブエージェントにする。

## 悪い場合から攻める

各検査役に、次の読み方を必ず試させる。

- 見出しだけを順に読んで、話が通じるか。
- 1枚飛ばして見たとき、次の枚が分かるか。
- 前提知識がまったくない人が、知らない言葉で止まらないか。
- たとえ（比喩）を別の意味に取り違えないか。
- スマホの小さな画面で、主な言葉が読めるか。
- 前回の指摘で直した所を、別の角度から崩せないか。前に直した所が元に戻っていないか。

## たとえの点検

たとえを使う講座では、最初に「たとえ → 本物」の対応表を作り、流れの検査役に渡す。

- 同じ本物を、枚によって別のたとえで呼んでいないか。
- 同じたとえを、別の本物に使っていないか。
- たとえの世界の常識（例: 車は整備が要る）が、本物の説明とぶつかっていないか。

## 指摘の扱いと記録

1. 指摘を「重い（理解が止まる・誤り）」「軽い（読みにくい）」に分ける。
2. 重い指摘は直し、直した版で全員の検査をやり直す。軽い指摘は直すか、直さない理由を書く。
3. 講師の言葉と食い違う直しはしない。講師に聞く。
4. 結果を、deck-spec.json と同じフォルダの `inspection/ledger.json` に書く。

```json
{
  "screenSha256": "（node -e で check-inspection.mjs の screenSha256 を使う。画面の欄だけのハッシュ）",
  "inspectedAt": "2027-01-02T12:00:00+09:00",
  "inspectors": [
    { "role": "受講者", "persona": "40代の店主", "blind": true, "findings": 5, "severeOpen": 0 },
    { "role": "流れ", "blind": true, "findings": 2, "severeOpen": 0 },
    { "role": "事実", "blind": true, "findings": 1, "severeOpen": 0 },
    { "role": "デザイン", "blind": true, "findings": 0, "severeOpen": 0 }
  ]
}
```

`screenSha256` は `node scripts/check-inspection.mjs --hash <deck-spec.json>` で出す。講師台本と読み上げ台本はハッシュに入らないので、台本だけを直しても再検査にはならない。画面の文言を1語でも直したら再検査になる。

`node scripts/check-inspection.mjs <deck-spec.json>` で、記録が今の画面に対するものか、4役がそろっているか、重い指摘が残っていないかを確かめる。合格するまで講師に見せない。

## この記録の限り

`check-inspection.mjs` とフックが確かめられるのは、記録が今の画面（文言とイラスト）のものか、4役がそろっているか、重い指摘が残っていないか、だけ。検査を本当にしたかは確かめられない。記録は、実際に検査役を動かした結果だけを書く。

## 禁止

- 機械の検査だけで「確認済み」と書く。
- 1人の検査役に全部の役割を兼ねさせる。
- 前の版の検査結果を、直した版の結果として使う。
- 実際に見ていない枚を「問題なし」と書く。
- 検査をしていないのに inspection/ledger.json を書く。

---

<!-- 正本: .agents/skills/kyozai-narration/SKILL.md -->

# KYOZAI Narration

## 手順

1. 内容を凍結し、描画と役割ごとの検査（kyozai-inspect）が終わった版を使う。`narration` は画面に出ないので、足しても検査のやり直しにはならない。
2. 各スライドの `narration` に、読み上げる文を書く。
   - 画面の文字、`speakerNotes`、出典ファイルと食い違うことを書かない。数字は出典の言い方に合わせる（例: 「1,000万人超」は「1000万人を超える人」）。
   - 画面にない話を足すときは、`speakerNotes` か出典にあるものだけにする。
   - 話し言葉の平易な日本語で、1枚30秒〜1分（約150〜300字）を目安にする。
   - 1文を短く切る。かっこ、記号、URLは読み上げられるので書かない。
3. 講座だけの読み方は、deck-spec.json の `narrationReadings` に `{ "from": "表記", "to": "読み" }` で足す。よく出る表記は `presets/readings-ja.json` にある。
4. 書き出す。

```bash
node scripts/export-narration.mjs outputs/drafts/{job_id}/deck-spec.json outputs/drafts/{job_id}/narration.md
```

5. 指摘（台本のない枚、英字の残り）が0件になるまで直す。英字が残ったら、その表記を `narrationReadings` に足す。
6. 書き出したファイルを、講師へそのまま渡す。各枚の「## 」見出しの下の文だけを音声合成に貼れば、1枚分の音声になる。

## 守ること

- 表示の文言は変えない。台本のために画面を直したくなったら、kyozai-revise で直し、検査をやり直す。
- 料金や申し込みなど、講師が画面で言わないと決めた話を台本に足さない。
- 読み方を音声合成の発音辞書で指定する方法もある。講師がその設定を使っていないときは、台本の表記で直す。

---

<!-- 正本: shared/kyozai-design-profile.json -->

## 標準デザイン（kyozai-standard@1.0.0）

```json
{
  "id": "kyozai-standard",
  "version": "1.0.0",
  "canvas": {
    "width": 1672,
    "height": 941,
    "ratio": "16:9"
  },
  "palette": {
    "background": "#FFFFFF",
    "text": "#0A0A0A",
    "primary": "#075AC8",
    "primaryDark": "#064897",
    "secondaryBackground": "#F2F2F2",
    "border": "#929292",
    "muted": "#5D6673"
  },
  "typography": {
    "family": "Noto Sans JP, Yu Gothic UI, Yu Gothic, sans-serif",
    "titleWeight": 800,
    "bodyWeight": 500,
    "letterSpacing": 0
  },
  "spacing": {
    "outerPercent": 6,
    "titleRulePixels": 4,
    "radiusPixels": 6
  },
  "rules": {
    "oneThemePerSlide": true,
    "titleIsConclusion": true,
    "coverRequired": true,
    "actionSlideRequired": true,
    "speakerNotesOutsideCanvas": true,
    "maxVisibleBullets": 4,
    "minimumBodyPointEquivalent": 24,
    "scriptCharactersPerMinute": 300,
    "logoByDefault": false
  },
  "layoutFamilies": [
    "cover",
    "focus",
    "compare",
    "sequence",
    "evidence",
    "checklist",
    "action"
  ],
  "layoutDefinitions": {
    "common": {
      "header": "slide number only at upper right",
      "title": "single conclusion headline at upper left",
      "titleRule": "full-width primary-blue rule directly below title",
      "footer": "none",
      "speakerNotes": "outside the 16:9 canvas"
    },
    "cover": "key message in the upper-middle, learning outcomes as two to four gray bars below",
    "focus": "large blue key message on the left, supporting bullets on the right",
    "compare": "two equal gray columns with content-specific blue labels and half of the bullets in each column",
    "sequence": "three to four horizontal numbered gray steps connected from left to right",
    "evidence": "large blue evidence statement on the left, supporting facts on the right",
    "checklist": "two-column grid of gray checklist rows with blue checks",
    "action": "single blue action statement on the left, numbered next actions on the right"
  },
  "avoid": [
    "dark full-slide background",
    "purple gradient as the main slide treatment",
    "decorative stock imagery",
    "the same layout on three consecutive slides",
    "speaker notes inside the slide canvas",
    "dense paragraphs"
  ]
}
```

---

<!-- 正本: assets/packs/kyozai-standard/manifest.json -->

## 素材パック（assets/packs/kyozai-standard）

黒の線画（stroke=currentColor, 線幅2）。強調するときだけ #075AC8 で塗る。1枚に使うアイコンは3つまで。

| id | 意味 |
|---|---|
| users | 受講者・チーム・対象者 |
| user | 一人の人・講師 |
| target | 到達点・ゴール |
| goal | 目標達成 |
| flag | 出発点・節目 |
| lightbulb | 気づき・アイデア |
| circle-check | できたこと・合格 |
| list-checks | 確認項目 |
| arrow-right | 次へ・流れ |
| repeat | 繰り返し・改善の回転 |
| clock | 時間・所要時間 |
| calendar | 日程 |
| message-circle | 会話・質問 |
| circle-help | 疑問・質疑応答 |
| shield-check | 安全・守ること |
| triangle-alert | 注意・危険 |
| file-text | 資料・文書 |
| image | 画像 |
| chart-column | 数の比較 |
| chart-line | 推移 |
| search | 調べる |
| wrench | 設定・作業 |
| rocket | 始める・すぐ使う |
| graduation-cap | 学び・講座 |
| presentation | 講義・発表 |
| hand-helping | 支援・手伝う |
| route | 手順の道筋 |
| split | 分担・分かれる |
| git-compare | 比べる |
| thumbs-up | 良い例 |
| mic | 話す・音声 |
| monitor | パソコン画面 |
| laptop | パソコン作業 |
| smartphone | スマホ |
| mail | メール・連絡 |
| book-open | 教材・読む |
| workflow | 仕組み・流れの全体 |
| layers | 重なり・階層 |

| 型 | 合うアイコン |
|---|---|
| cover | graduation-cap, presentation, target |
| focus | lightbulb, target, goal, users, workflow |
| compare | git-compare, thumbs-up, triangle-alert, split |
| sequence | route, arrow-right, flag, workflow, repeat |
| evidence | chart-column, chart-line, search, file-text |
| checklist | list-checks, circle-check, shield-check, triangle-alert |
| action | rocket, circle-check, calendar, mail |

人物イラスト: 未収録。全身イラストは配布元からの手動取得が必要なため未収録。収録まで人物は使わず、users/user アイコンで代える。

グラフの決まり:
- bar-compare（2〜5項目の数の比較）: 最大値だけ #075AC8、他はグレー。目盛り線なし。値をバーの端に書く。単位を必ず書く。
- line-trend（時系列の推移）: 線は1〜2本。最後の点にだけ値を書く。単位と期間を書く。
- before-after（前後2値の比較）: 2本の棒と差分の矢印。数値は出典がある場合だけ。
