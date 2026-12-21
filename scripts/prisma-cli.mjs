import { spawnSync } from "node:child_process";
import path from "node:path";

export function rodarPrisma(args, schema) {
  const bin = path.resolve(process.cwd(), "node_modules/prisma/build/index.js");
  const resultado = spawnSync(process.execPath, [bin, ...args, "--schema", schema], {
    stdio: "inherit",
    env: process.env,
  });
  if (resultado.status !== 0) {
    throw new Error(`prisma ${args.join(" ")} falhou.`);
  }
}
