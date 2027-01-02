#!/usr/bin/env bash
#
# スライドのHTML描画と検査に要るもの（依存、日本語フォント、Chromium）をそろえ、見本のデッキで動くことまで確かめる。
# 何度実行しても同じ結果になる。そろっていれば数秒で終わる。
#
# 講師は非エンジニアなので、これは講師ではなくAIが実行する。
# - Claude Code では、会話が始まるたびに .claude/settings.json の SessionStart フックが自動で実行する。
# - 描画の検査（scripts/check-deck-render.mjs）も、Chromiumが動かなければ自分でこれを実行してからやり直す。
# - それ以外のAIは、作業の最初に自分で実行する。
#
# 使い方:
#   bash scripts/setup-render-env.sh                 # 足りないものを入れ、見本で確かめる
#   bash scripts/setup-render-env.sh --session-start # 会話の始まり用。そろっていれば1行だけ出してすぐ終わる
# 見つけたChromiumのパスは .kyozai/env.json に残し、描画の検査が自動で使う（環境変数 KYOZAI_CHROME があればそちらを優先）。

set -euo pipefail
cd "$(dirname "$0")/.."

mode="${1:-}"
state_dir=".kyozai"
state_file="$state_dir/env.json"
chromium_pkg="@sparticuz/chromium@158.0.1"

note() { [ "$mode" = "--session-start" ] || echo "• $*"; }
die() {
  # 会話の始まりでは、失敗もAIに見える標準出力に書き、会話は止めない（終了コード0）。
  if [ "$mode" = "--session-start" ]; then
    echo "KYOZAIの描画環境を準備できませんでした: $*。講師は非エンジニアなので、講師にコマンドを頼まず、描画の前にAIが bash scripts/setup-render-env.sh を実行して原因を確かめてください。"
    exit 0
  fi
  echo "✗ 描画環境の準備: $*" >&2
  exit 1
}
# 途中のコマンドが思わぬ形で失敗したときも、同じ伝え方にする。
trap 'status=$?; [ $status -eq 0 ] || die "途中で失敗しました（終了コード $status、行 $LINENO）"' ERR
as_root() { if [ "$(id -u)" = "0" ]; then "$@"; elif command -v sudo >/dev/null 2>&1; then sudo -n "$@"; else return 1; fi; }
# pipefail の下で grep -q が早く終わると fc-list が失敗扱いになるので、一覧を先に取ってから探す。
has_font() {
  # fc-list の無い環境（mac、Windows）は、OSの日本語フォントがある前提で進める。
  command -v fc-list >/dev/null 2>&1 || return 0
  local fonts; fonts="$(fc-list 2>/dev/null || true)"; grep -q "Noto Sans CJK JP\|Noto Sans JP" <<<"$fonts"
}
saved_chrome() { [ -f "$state_file" ] && node -e 'const s=require(process.argv[1]);process.stdout.write(s.chrome||"")' "$PWD/$state_file" 2>/dev/null || true; }
safe_exe() {
  # 誰でも書ける /tmp の実行ファイルは、自分のもので、ほかの人が書き換えられないときだけ使う。
  local file="$1"
  [ -n "$file" ] && [ -x "$file" ] || return 1
  case "$file" in /tmp/*) [ -O "$file" ] && [ -z "$(find "$file" -perm -o+w)" ] || return 1 ;; esac
}
# 実際に起動できるかも確かめる（壊れたファイルをつかみ続けないため）。
usable() {
  safe_exe "$1" || return 1
  if command -v timeout >/dev/null 2>&1; then timeout 30 "$1" --version >/dev/null 2>&1; else "$1" --version >/dev/null 2>&1; fi
}
save_chrome() {
  mkdir -p "$state_dir"
  node -e 'const fs=require("fs");const [file,chrome]=process.argv.slice(1);fs.writeFileSync(file+".tmp",JSON.stringify({chrome},null,2)+"\n");fs.renameSync(file+".tmp",file)' "$state_file" "$1"
}
deps_ready() { [ -d node_modules/ajv ] && [ -d apps/web/node_modules/@playwright/test ] && [ -d tools/proofread/node_modules ]; }

# 0) 会話の始まり: すでにそろっていれば何もしない
if [ "$mode" = "--session-start" ]; then
  chrome="${KYOZAI_CHROME:-$(saved_chrome)}"
  if deps_ready && has_font && usable "$chrome"; then
    echo "KYOZAIの描画環境は準備済みです（Chromium: $chrome）。描画と検査はそのまま実行できます。講師は非エンジニアなので、コマンドはAIが実行してください。"
    exit 0
  fi
fi

# 1) Node と依存
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' || die "Node 22 以上が要ります（今: $(node -v 2>/dev/null || echo なし)）"
if [ ! -d node_modules/ajv ] || [ ! -d apps/web/node_modules/@playwright/test ]; then
  note "依存を入れます（pnpm install --frozen-lockfile）"
  pnpm install --frozen-lockfile >/dev/null
fi
if [ ! -d tools/proofread/node_modules ]; then
  note "校正の道具を入れます"
  pnpm --dir tools/proofread install --frozen-lockfile --ignore-workspace >/dev/null
fi
if [ -d .git ] && [ -d node_modules/lefthook ]; then pnpm hooks:install >/dev/null 2>&1 && note "コミット前の検査（Lefthook）を有効にしました" || true; fi

# 2) 日本語フォント（無いと文字が豆腐になり、はみ出し検査も狂う）
if has_font; then
  note "日本語フォント: あり"
elif command -v apt-get >/dev/null 2>&1 && as_root apt-get update -qq >/dev/null 2>&1 && as_root apt-get install -y -qq fonts-noto-cjk >/dev/null 2>&1; then
  note "日本語フォント: fonts-noto-cjk を入れました"
else
  die "日本語フォント（Noto Sans CJK JP）を入れられませんでした。管理者の権限がある環境で fonts-noto-cjk を入れてください"
fi

# 3) Chromium。KYOZAI_CHROME → 前に見つけたもの → Playwright公式 → 手元のChromium → 配布パッケージ の順に探す
chrome="${KYOZAI_CHROME:-}"
if [ -n "$chrome" ] && [ ! -x "$chrome" ]; then die "KYOZAI_CHROME のパスが実行できません: $chrome"; fi
if [ -z "$chrome" ] && usable "$(saved_chrome)"; then chrome="$(saved_chrome)"; fi
if [ -z "$chrome" ] && pnpm --filter web exec playwright install chromium >/dev/null 2>&1; then
  candidate="$(cd apps/web && node -e 'process.stdout.write(require("@playwright/test").chromium.executablePath())' 2>/dev/null || true)"
  if usable "$candidate"; then chrome="$candidate"; note "Chromium: Playwright公式の手順で入れました"; fi
fi
if [ -z "$chrome" ]; then
  for candidate in "$(command -v chromium || true)" "$(command -v chromium-browser || true)" "$(command -v google-chrome || true)" /tmp/chromium; do
    if usable "$candidate"; then chrome="$candidate"; break; fi
  done
fi
if [ -z "$chrome" ]; then
  # Playwrightのダウンロード先が塞がれた環境（クラウドの作業環境など）向け。npmの配布パッケージからChromiumを取り出す。
  note "Chromium: 配布パッケージ（$chromium_pkg）から取り出します"
  pkg_dir="${HOME:-/tmp}/.cache/kyozai-chromium"
  mkdir -p "$pkg_dir"
  npm install --prefix "$pkg_dir" --no-save --no-audit --no-fund --ignore-scripts "$chromium_pkg" >/dev/null 2>&1 || die "Chromiumを取り出せませんでした。ChromeかChromiumを入れて、KYOZAI_CHROME にパスを入れてください"
  chrome="$(cd "$pkg_dir" && node --input-type=module -e 'import chromium from "@sparticuz/chromium"; process.stdout.write(await chromium.executablePath())' 2>/dev/null || true)"
  # 取り出し先に他人の置いたファイルがあると、それが返ることがある。自分のもので起動できるときだけ使う。
  usable "$chrome" || die "取り出したChromiumが使えません（$chrome）。ChromeかChromiumを入れて、KYOZAI_CHROME にパスを入れてください"
fi
save_chrome "$chrome"
note "Chromium: $chrome（.kyozai/env.json に残しました）"

# 4) 見本のデッキで、描画と検査まで通るかを確かめる
work="$(mktemp -d)"
cp templates/example-deck-spec.json "$work/deck-spec.json"
node scripts/render-deck-html.mjs "$work/deck-spec.json" "$work/slides.html" >/dev/null
if ! KYOZAI_SKIP_AUTO_SETUP=1 node scripts/check-deck-render.mjs "$work/deck-spec.json" "$work/slides.html" "$work/images" >"$work/check.log" 2>&1 || [ ! -f "$work/images/slides.pdf" ]; then
  # 次の準備で別のChromiumを探し直せるよう、残したパスを消す。
  rm -f "$state_file"
  die "見本のデッキの描画検査が通りませんでした（$work/check.log）"
fi
rm -rf "$work"
if [ "$mode" = "--session-start" ]; then
  echo "KYOZAIの描画環境を準備しました（見本のデッキでPDFまで確認済み）。講師は非エンジニアなので、コマンドはAIが実行してください。"
else
  note "見本のデッキを描画し、PDFまで書き出せました。描画の検査は .kyozai/env.json のChromiumを自動で使います"
fi
