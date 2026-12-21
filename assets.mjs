import { mkdirSync, copyFileSync, readdirSync } from "node:fs";
for (const d of ["engine", "licenses"])
  mkdirSync("public/" + d, { recursive: true });
for (const file of readdirSync("node_modules/stockfish/src").filter((f) =>
  f.includes("lite-single-"),
))
  copyFileSync(
    "node_modules/stockfish/src/" + file,
    "public/engine/stockfish." + file.split(".").pop(),
  );
for (const pkg of [
  "stockfish",
  "chess.js",
  "react",
  "react-dom",
  "scheduler",
  "workbox-core",
  "lucide-react",
  "@fontsource-variable/manrope",
]) {
  const dir = "node_modules/" + pkg + "/";
  copyFileSync(
    dir + readdirSync(dir).find((f) => /^(license|copying)/i.test(f)),
    "public/licenses/" + pkg.split("/").pop() + ".txt",
  );
}
copyFileSync("LICENSE", "public/licenses/mentor.txt");
copyFileSync("node_modules/stockfish/AUTHORS", "public/licenses/authors.txt");
