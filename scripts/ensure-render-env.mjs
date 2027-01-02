// 描画に要るものが足りないとき、講師に頼まず、scripts/setup-render-env.sh を自分で1回だけ実行する。
import { spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function ensureRenderEnv(reason) {
  if (process.env.KYOZAI_SKIP_AUTO_SETUP) return false;
  console.error(`${reason}ため、描画環境を自動で準備します（scripts/setup-render-env.sh）`);
  const setup = spawnSync("bash", [path.join(root, "scripts/setup-render-env.sh")], { cwd: root, stdio: ["ignore", "inherit", "inherit"], env: { ...process.env, KYOZAI_SKIP_AUTO_SETUP: "1" } });
  process.env.KYOZAI_SKIP_AUTO_SETUP = "1";
  if (setup.status !== 0) throw new Error(`描画環境を準備できませんでした（${reason}）`);
  return true;
}
