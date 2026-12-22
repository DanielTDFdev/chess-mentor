import { feeds } from "./kokoro-input.mjs";
import "./engine/spanish.js";
import * as ort from "./engine/alex-v1/ort.wasm.min.mjs";
const base = new URL("./engine/alex-v1/", self.location.href);
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = base.href;
async function read(name) {
  const response = await fetch(new URL(name, base));
  if (!response.ok) throw Error(name);
  return response.arrayBuffer();
}
async function load() {
  const style = new Float32Array(await read("alex.bin"));
  const weights = new Uint8Array(92361116); // Kokoro 1.0 Q8
  let offset = 0;
  for (let i = 0; i < 6; i++) {
    const chunk = new Uint8Array(await read("kokoro-q8.part" + i + ".bin"));
    weights.set(chunk, offset);
    offset += chunk.length;
    postMessage({ progress: i + 1 });
  }
  const session = await ort.InferenceSession.create(
    weights.subarray(0, offset),
    { executionProviders: ["wasm"] },
  );
  return { session, style };
}
let pending;
let busy = false;
let model;
self.onmessage = async ({ data }) => {
  pending = data;
  if (busy) return;
  busy = true;
  try {
    model ??= await load();
    while (pending) {
      const { id, text } = pending;
      pending = undefined;
      if (!text) {
        postMessage({ id });
        continue;
      }
      const { session, style } = model;
      const output = await session.run(feeds(ort, text, self.lexicon, style));
      const samples = output[session.outputNames[0]].data;
      postMessage({ id, samples }, [samples.buffer]);
    }
  } catch (e) {
    postMessage({ error: String(e) });
  } finally {
    busy = false;
  }
};
