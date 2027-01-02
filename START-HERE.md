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

講座の作業で使う版は、コミット番号で固定する。今の固定版は `37a7b03`（2027年1月2日）。`dd2a614` はイラスト・表・数字・層の図が使えない。固定した版を変えるときは、講師に新しいコミット番号を伝える。
