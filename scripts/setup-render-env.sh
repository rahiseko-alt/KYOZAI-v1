#!/usr/bin/env bash
#
# スライドのHTML描画と検査に要るもの（依存、日本語フォント、Chromium）を1コマンドでそろえ、
# 見本のデッキを描画して動くことまで確かめる。何度実行しても同じ結果になる。
#
# 使い方:
#   bash scripts/setup-render-env.sh
# 手元のChromeを使うときは、先に環境変数 KYOZAI_CHROME に実行ファイルのパスを入れる。

set -euo pipefail
cd "$(dirname "$0")/.."

note() { echo "• $*"; }
die() { echo "✗ $*" >&2; exit 1; }
as_root() { if [ "$(id -u)" = "0" ]; then "$@"; elif command -v sudo >/dev/null 2>&1; then sudo "$@"; else return 1; fi; }

# 1) Node と依存
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' || die "Node 22 以上が要ります（今: $(node -v 2>/dev/null || echo なし)）"
if [ ! -d node_modules/ajv ] || [ ! -d apps/web/node_modules/@playwright/test ]; then
  note "依存を入れます（pnpm install --frozen-lockfile）"
  pnpm install --frozen-lockfile
fi
if [ ! -d tools/proofread/node_modules ]; then
  note "校正の道具を入れます"
  pnpm --dir tools/proofread install --frozen-lockfile --ignore-workspace
fi

if [ -d .git ]; then pnpm hooks:install >/dev/null && note "コミット前の検査（Lefthook）を有効にしました"; fi

# 2) 日本語フォント（無いと文字が豆腐になり、はみ出し検査も狂う）
if fc-list 2>/dev/null | grep -q "Noto Sans CJK JP\|Noto Sans JP"; then
  note "日本語フォント: あり"
elif command -v apt-get >/dev/null 2>&1 && as_root apt-get update -qq >/dev/null && as_root apt-get install -y fonts-noto-cjk >/dev/null; then
  note "日本語フォント: fonts-noto-cjk を入れました"
else
  die "日本語フォント（Noto Sans CJK JP）を入れてください。apt が使えない環境では、OSのフォント追加の手順に従ってください"
fi

# 3) Chromium。KYOZAI_CHROME → Playwright公式 → 手元にあるChromium の順に探す
chrome="${KYOZAI_CHROME:-}"
if [ -n "$chrome" ] && [ ! -x "$chrome" ]; then die "KYOZAI_CHROME のパスが実行できません: $chrome"; fi
if [ -z "$chrome" ]; then
  if pnpm --filter web exec playwright install chromium >/dev/null 2>&1; then
    note "Chromium: Playwright公式の手順で入れました"
  else
    for candidate in "$(command -v chromium || true)" "$(command -v chromium-browser || true)" "$(command -v google-chrome || true)" /tmp/chromium; do
      [ -n "$candidate" ] && [ -x "$candidate" ] || continue
      # 誰でも書ける場所の実行ファイルは、自分のもので、ほかの人が書き換えられないときだけ使う。
      if [ "$candidate" = /tmp/chromium ] && { [ ! -O "$candidate" ] || [ -n "$(find "$candidate" -perm -o+w)" ]; }; then continue; fi
      chrome="$candidate"; break
    done
    [ -n "$chrome" ] || die "Chromiumを入れられませんでした。ダウンロードが塞がれている環境では、ChromeかChromiumを入れて KYOZAI_CHROME にパスを入れてください"
    note "Chromium: Playwrightのダウンロードが使えないため、手元の $chrome を使います"
  fi
fi

# 4) 見本のデッキで、描画と検査まで通るかを確かめる
work="$(mktemp -d)"
cp templates/example-deck-spec.json "$work/deck-spec.json"
node scripts/render-deck-html.mjs "$work/deck-spec.json" "$work/slides.html" >/dev/null
KYOZAI_CHROME="$chrome" node scripts/check-deck-render.mjs "$work/deck-spec.json" "$work/slides.html" "$work/images" >"$work/check.log" 2>&1 \
  || die "見本のデッキの描画検査が通りませんでした（$work/check.log）。フォントかChromiumを見直してください"
[ -f "$work/images/slides.pdf" ] || die "PDFが書き出されませんでした"
note "見本のデッキを描画し、PDFまで書き出せました（$work）"

if [ -n "$chrome" ]; then
  echo
  echo "描画と検査の前に、次の1行を実行してください:"
  echo "  export KYOZAI_CHROME=$chrome"
fi
