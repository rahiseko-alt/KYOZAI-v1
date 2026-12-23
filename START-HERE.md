# START HERE｜講座スライドを作るAIへ

このリポジトリを取得したAIが、講座スライドを作るときに最初に読む1枚。
ここに書いた順番で、`.agents/skills/` のSkillを使う。

開発（アプリ、Gate、Cloudflare、CI）の決まりは `AGENTS.md` にある。スライドを作るだけなら、`AGENTS.md` のGateや開発手順は読まなくてよく、守る必要もない。秘密情報と第三者の個人情報を扱わない決まりだけは、スライド作りでも守る。

## 1. 環境を確かめる

| 確かめること | ある場合 | ない場合 |
|---|---|---|
| shell と Node 22 | `scripts/` と `tools/proofread` を使う | `bundle/kyozai-chat.md` だけに従う |
| 画像生成ツール | kyozai-slide の Step 8 で1枚ずつ画像にする | `scripts/render-deck-html.mjs` でHTMLに描画する |
| ファイルを書ける場所 | `outputs/` に書く | 成果物をチャットに出す |

## 2. 工程

止まる場所は2つだけ。講座カードと、完成したスライドを講師に見せるとき。

| 順 | 工程 | 使うもの | 止まるか |
|---|---|---|---|
| 1 | 壁打ち | `kyozai-hearing` で講座カードを作る | 講師の「OK」まで止まる |
| 2 | 中身を作る | `kyozai-slide` の Step 1〜5。講座カードを台本・資料として読む | 止まらない |
| 3 | 素材を選ぶ | `assets/packs/kyozai-standard/manifest.json` から、各スライドのアイコンを3つまで選ぶ | 止まらない |
| 4 | 校正 | `kyozai-proofread` | 指摘が残る間は次へ進まない |
| 5 | 凍結と描画 | `kyozai-slide` の Step 6〜10。画像生成がなければHTML描画 | 止まらない |
| 6 | 見せる | 全枚の一覧を講師に見せる | 講師の判断を待つ |
| 7 | 直す | `kyozai-revise`。指定されたスライドだけを変える | 止まらない |

kyozai-slide は、途中確認を求めないと最後まで進む。工程2では「Step 5 まで進んで止まる」と指示して使う。

講師用のカンペや持ち帰り資料が要るときは、完成後に `kyozai-support` を使う。

## 3. deck-spec.json に足してよい欄

kyozai-slide の deck-spec.json に、次の2つを足してよい。どちらも省略できる。

```json
{
  "assets": { "icons": ["target", "users"] },
  "chart": { "type": "bar-compare", "unit": "時間", "caption": "作業時間の比較", "items": [{ "label": "手作業", "value": 6 }, { "label": "AIと分担", "value": 2 }] }
}
```

- `assets.icons` は manifest の `id` だけを書く。1枚3つまで。manifest の `layoutFit` にあるものを優先する。
- `chart` は出典のある数字だけに使う。出典のない数字でグラフを作らない。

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
```

アプリ（`apps/web`）の install はスライド作りには要らない。

## 5. 守ること

- 講座カードと講師の言葉にない事実・数字を足さない。
- 1回に1問だけ聞く。講師が決めることを先回りして決めない。
- 素材は `assets/packs/` にあるものだけを使う。出所のわからない画像を使わない。
- 講座固有の資料、受講者の名前、生成した画像をこのリポジトリにコミットしない。
- 実行していない検査を「確認済み」と書かない。
