// 生成した絵を、スライドのイラスト枠（横長3:2、1200×800のPNG）にそろえる。
// 全解像度の画像が1枚で取れたときは1枚を、画面の写真を上から順に撮ったときは複数枚を渡す（重なりは --overlap で消す）。
// 使い方: node scripts/fit-illustration.mjs <出力.png> <入力1.png> [入力2.png ...] [--overlap 画素数]
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sharp = createRequire(path.join(root, "apps/web/package.json"))("sharp");

async function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf("--overlap");
  const overlap = at >= 0 ? Number(args.splice(at, 2)[1]) : 0;
  const [output, ...inputs] = args;
  if (!output || !inputs.length || !Number.isFinite(overlap) || overlap < 0) throw new Error("使い方: node scripts/fit-illustration.mjs <出力.png> <入力1.png> [入力2.png ...] [--overlap 画素数]");
  const tiles = await Promise.all(inputs.map(async (file) => ({ file, meta: await sharp(file).metadata() })));
  const width = tiles[0].meta.width;
  if (tiles.some((tile) => tile.meta.width !== width)) throw new Error("つなぐ画像は、すべて同じ幅にしてください");
  if (tiles.length > 1 && tiles.some((tile) => overlap >= tile.meta.height)) throw new Error(`--overlap（${overlap}）は、どの画像の高さよりも小さくしてください`);
  let top = 0;
  const layers = tiles.map((tile, index) => {
    const layer = { input: tile.file, top: index === 0 ? 0 : top - overlap, left: 0 };
    top = layer.top + tile.meta.height;
    return layer;
  });
  const joined = await sharp({ create: { width, height: top, channels: 4, background: "#FFFFFF" } }).composite(layers).png().toBuffer();
  await mkdir(path.dirname(path.resolve(output)), { recursive: true });
  const info = await sharp(joined).flatten({ background: "#FFFFFF" }).resize(1200, 800, { fit: "contain", background: "#FFFFFF" }).png().toFile(output);
  console.log(`${inputs.length}枚から ${info.width}×${info.height} のイラストを書き出しました: ${output}（元の幅 ${width}、高さ ${top}）`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
