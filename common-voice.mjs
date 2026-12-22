// Prepare frequently repeated explanations once, on the build machine.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import * as ort from "onnxruntime-node";
import { feeds } from "./public/kokoro-input.mjs";
import { replay, names } from "./src/chess.ts";
import { annotate } from "./src/mentor.ts";
import { demonstrate } from "./src/demo.ts";
const texts = new Set([
  "Probá avanzar dos pasos el peón que está delante de tu rey.",
  "También podés avanzar el de la dama. Así les abrís camino a tus piezas.",
]);
for (const name of Object.values(names)) {
  const piece = (["dama", "torre"].includes(name) ? "la " : "el ") + name;
  for (const sentence of [
    "Mirá tu " + name + ".",
    "Moviste " + piece + ".",
    "El rival movió " + piece + ".",
    "Una opción es mover tu " + name + " acá.",
  ])
    texts.add(sentence);
}
for (const [history, lines] of [
  [
    [],
    [
      "e4 e5",
      "e4 d5",
      "d4 Nf6",
      "e4 c5",
      "d4 d5",
      "Nf3 Nf6",
      "c4 e5",
      "e3 d5",
      "Nc3 d5",
      "a3 e5",
      "b3 e5",
      "g3 d5",
    ],
  ],
  [
    ["e4", "e5"],
    ["Nf3 Nc6", "Bc4 Nf6", "d4 exd4"],
  ],
  [
    ["d4", "d5"],
    ["c4 e6", "Bf4 Nf6", "Nf3 Nf6"],
  ],
  [
    ["e4", "e5", "Nf3", "Nc6"],
    ["Bb5 a6", "Bc4 Bc5"],
  ],
]) {
  for (const pair of lines) {
    const board = replay(history),
      fen = board.fen();
    const line = pair.split(" ").map((s) => {
      const m = board.move(s);
      for (const color of ["w", "b"])
        for (const p of annotate(m, color).phrases) texts.add(p.text);
      return m.lan;
    });
    for (const frame of await demonstrate(
      history,
      { fen, best: line[0], line },
      async () => line[1],
    ))
      texts.add(frame.text);
  }
}
const dir = "public/engine/alex-v1/";
const target = dir + "frases-051.bin";
const dict = JSON.parse(
  readFileSync("public/engine/spanish.js", "utf8").slice(13, -1),
);
const key = createHash("sha256")
  .update(JSON.stringify([...texts]))
  .update(readFileSync("public/kokoro-input.mjs"))
  .update(
    JSON.stringify(
      [...texts].map((t) =>
        t
          .toLowerCase()
          .match(/[a-záéíóúñü]+/g)
          .map((w) => dict[w]),
      ),
    ),
  )
  .digest("hex");
if (
  !existsSync(target) ||
  !readFileSync(target).subarray(0, 64).equals(Buffer.from(key))
) {
  const weights = Buffer.concat(
    Array.from({ length: 6 }, (_, i) =>
      readFileSync(dir + "kokoro-q8.part" + i + ".bin"),
    ),
  );
  const style = new Float32Array(readFileSync(dir + "alex.bin").buffer);
  const data = new Map();
  const queue = [...texts];
  console.log("Preparando", queue.length, "frases de Alex");
  async function render() {
    const session = await ort.InferenceSession.create(weights, {
      intraOpNumThreads: 1,
      interOpNumThreads: 1,
    });
    while (queue.length) {
      const text = queue.shift();
      const result = await session.run(feeds(ort, text, dict, style));
      const samples = result[session.outputNames[0]].data;
      data.set(
        text,
        Buffer.from(
          Int16Array.from(samples, (v) =>
            Math.round(Math.max(-1, Math.min(1, v)) * 32767),
          ).buffer,
        ),
      );
      if (data.size % 10 === 0) console.log(data.size);
    }
    await session.release();
  }
  await Promise.all([render(), render()]);
  const index = Buffer.from(
    JSON.stringify([...texts].map((t) => [t, data.get(t).length / 2])),
  );
  const header = Buffer.alloc(68 + index.length + (index.length % 2), 32);
  header.write(key);
  header.writeUInt32LE(header.length, 64);
  index.copy(header, 68);
  writeFileSync(
    target,
    Buffer.concat([header, ...Array.from(texts, (t) => data.get(t))]),
  );
}
