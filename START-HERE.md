# START HERE｜講座スライドを作るAIへ

このリポジトリを取得したAIが、講座スライドを作るときに最初に読む1枚。
ここに書いた順番で、`.agents/skills/` のSkillを使う。

開発（アプリ、Gate、Cloudflare、CI）の決まりは `AGENTS.md` にある。スライドを作るだけなら、`AGENTS.md` のGateや開発手順は読まなくてよく、守る必要もない。秘密情報と第三者の個人情報を扱わない決まりだけは、スライド作りでも守る。

## 1. 環境を確かめる

| 確かめること | ある場合 | ない場合 |
|---|---|---|
| shell と Node 22 | `scripts/` と `tools/proofread` を使う | `bundle/kyozai-chat.md` だけに従う |
| 画像生成ツール | kyozai-slide の Step 8 で1枚ずつ画像にする。文字の正確さを優先するなら、HTMLに描画してイラストだけを画像にする（6章） | `scripts/render-deck-html.mjs` でHTMLに描画する |
| ファイルを書ける場所 | `outputs/` に書く | 成果物をチャットに出す |

## 2. 工程

止まる場所は2つだけ。講座カードと、完成したスライドを講師に見せるとき。

| 順 | 工程 | 使うもの | 止まるか |
|---|---|---|---|
| 1 | 壁打ち | `kyozai-hearing` で講座カードを作る | 講師の「OK」まで止まる |
| 2 | 中身を作る | `kyozai-slide` の Step 1〜5。講座カードを台本・資料として読む | 止まらない |
| 3 | 素材を選ぶ | `assets/packs/kyozai-standard/manifest.json` から、各スライドのアイコンを3つまで選ぶ | 止まらない |
| 4 | 校正 | `kyozai-proofread` | 指摘が残る間は次へ進まない |
| 5 | 凍結と描画 | `kyozai-slide` の Step 6〜10。画像生成がなければHTML描画。HTML描画では続けて `scripts/check-deck-render.mjs` を実行し、全枚を目で見る | 指摘が残る間は次へ進まない |
| 6 | 見せる | 全枚の一覧を講師に見せる | 講師の判断を待つ |
| 7 | 直す | `kyozai-revise`。指定されたスライドだけを変える | 止まらない |

kyozai-slide は、途中確認を求めないと最後まで進む。工程2では「Step 5 まで進んで止まる」と指示して使う。

講師用のカンペや持ち帰り資料が要るときは、完成後に `kyozai-support` を使う。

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
- HTML描画で1行に収まる見出しは、全角22字くらいまで。アイコンを3つ置くと18字くらいまでになる。

### 図（HTML描画だけ）

`diagram` を書くと、箇条書きの代わりに図を描く。図を使うスライドの `bullets` は空にし、`layoutFamily` は内容に近い型（流れなら `sequence`、それ以外は `focus`）を書く。図の中の言葉も、校正してから凍結する。

| type | 使う場面 | 要素の数 |
|---|---|---|
| `loop` | 4つの動作を繰り返す | `steps` 4つ（`label`、`note`、`icon`）。抜ける条件は `exit`（`when`、`then`）、横の補足は `notes` 3行まで |
| `cards` | 3つの役割を分担する | `items` 3つ（`title`、`tag`、`text`、`noteTitle`、`note`、`icon`） |
| `branch` | 結果で次の動きが分かれる | `start`、`icon`、`cases` 3つ（`when`、`then`、`note`） |
| `stairs` | 段が上がるほど足すものが増える | `columns` 3つ（`title`、`note`、`items` 1〜3個） |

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

```bash
# 校正の準備（初回だけ）
pnpm --dir tools/proofread install --frozen-lockfile --ignore-workspace

# 表示文言と台本を書き出し、行の長さを検査する
node scripts/export-deck-text.mjs outputs/drafts/{job_id}/deck-spec.json outputs/drafts/{job_id}/proofread/deck-text.md

# textlint で校正する
pnpm --dir tools/proofread exec textlint --config .textlintrc.json "$PWD/outputs/drafts/{job_id}/proofread/deck-text.md"

# 画像生成がない環境で、HTMLに描画する
node scripts/render-deck-html.mjs outputs/drafts/{job_id}/deck-spec.json outputs/drafts/{job_id}/slides.html

# 描画した結果を実ブラウザで検査し、PNGとPDFを書き出す（はみ出しや文言の抜けがあれば終了コード2。文字を縮めず、言葉を短くして直す）
node scripts/check-deck-render.mjs outputs/drafts/{job_id}/deck-spec.json outputs/drafts/{job_id}/slides.html outputs/drafts/{job_id}/images
```

アプリ（`apps/web`）の install が要るのは、`check-deck-render.mjs` を使うときだけ（`pnpm install`）。ブラウザは `pnpm --filter web exec playwright install chromium` で入れるか、環境変数 `KYOZAI_CHROME` に手元のChromeのパスを入れる。

## 5. 守ること

- 講座カードと講師の言葉にない事実・数字を足さない。
- 1回に1問だけ聞く。講師が決めることを先回りして決めない。
- 素材は `assets/packs/` にあるものだけを使う。出所のわからない画像を使わない。
- 講座固有の資料、受講者の名前、生成した画像をこのリポジトリにコミットしない。
- 実行していない検査を「確認済み」と書かない。

## 6. イラストの作り方

文字はHTMLが描き、画像生成には絵だけを描かせる。1つの講座の絵は、全枚を同じ道具と同じモデルで作る。道具は Google Flow を第一候補にする。

1. 文言を凍結した後に作る。絵が理解を助けるスライドだけを選び、全枚には入れない。
2. 最初に基準の絵を1枚作り、講師に見せて絵柄を決める。
3. 2枚目からは、基準の絵を参照画像として渡す。次の共通の指示も毎回そのまま付ける。

   ```text
   シンプルな線画。線は黒、強調は青 #075AC8、面は薄いグレー #F2F2F2。背景は透過。
   文字、数字、ロゴ、透かしを入れない。描くのは1つの場面だけ。余白を広く取る。
   ```

4. PNGで保存し、`deck-spec.json` と同じフォルダの中の `illustrations/` に置く。
5. 絵に文字が混ざっていないか、絵柄がそろっているか、スライドの主張と合っているかを目で見る。合わない絵だけを作り直す。

Google Flow の操作にはGoogleアカウントへのログインが要る。ブラウザを操作できないAIは、各枚の指示文を一覧にして講師へ渡し、できた画像を受け取って配置する。実在の作品やキャラクターに似せない。
