---
name: kyozai-proofread
description: KYOZAI Proofread。スライドの表示文言と講師台本の日本語を、textlintとAIの点検表の2段で校正するSkill。主語の混在、回りくどさ、読者に合わない難しさや幼さ、長すぎる行、文体の混在、AIらしい誇張を見つけて直す。kyozai-slideの内容凍結（Step 6）の前に必ず通す。「日本語を直して」「校正して」「文章がおかしい」「読みにくい」「主語がバラバラ」等で発火。
---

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
