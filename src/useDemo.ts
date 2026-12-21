import { useState, useEffect, type RefObject } from "react";
import type { Engine, Analysis } from "./engine";
import { demonstrate, type Scene } from "./demo";

export function useDemo(
  moves: string[],
  analysis: Analysis | undefined,
  engine: RefObject<Engine | null>,
  available: boolean,
  voice: boolean,
) {
  const [running, run] = useState(false);
  const [frames, setFrames] = useState<Scene[]>([]);
  const [index, seek] = useState(0);
  const [failed, fail] = useState(false);
  const active = running && available;
  const scene = active ? frames[index] : undefined;
  function start() {
    fail(false);
    setFrames([]);
    seek(0);
    run(true);
  }
  function stop() {
    run(false);
  }
  useEffect(() => {
    if (!available) {
      run(false);
      fail(false);
    }
  }, [available]);
  useEffect(() => {
    if (!active || !analysis) return;
    const controller = new AbortController();
    const signal = controller.signal;
    demonstrate(
      moves,
      analysis,
      async (fen) => (await engine.current!.search(fen, signal)).best,
    )
      .then((steps) => {
        if (!signal.aborted) setFrames(steps);
      })
      .catch(() => {
        if (!signal.aborted) {
          fail(true);
          run(false);
        }
      });
    return () => controller.abort();
  }, [active, analysis, moves, engine]);
  useEffect(() => {
    if (!active) return;
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") run(false);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [active]);
  useEffect(() => {
    if (!scene) return;
    const delay =
      scene.stage === "focus"
        ? 1300
        : Math.max(3200, scene.text.split(" ").length * 320);
    let cancelled = false;
    const advance = () => {
      if (cancelled) return;
      if (index + 1 === frames.length) run(false);
      else seek(index + 1);
    };
    let timer = window.setTimeout(advance, delay);
    const speak =
      voice &&
      window.speechSynthesis &&
      typeof SpeechSynthesisUtterance !== "undefined";
    if (speak) {
      const speech = new SpeechSynthesisUtterance(scene.text);
      speech.lang = "es-AR";
      speech.rate = 0.96;
      const started = performance.now();
      function finish(ms: number) {
        if (cancelled) return;
        clearTimeout(timer);
        timer = window.setTimeout(
          advance,
          Math.max(ms, delay - (performance.now() - started)),
        );
      }
      speech.onend = () => finish(280);
      speech.onerror = () => finish(0);
      try {
        window.speechSynthesis.speak(speech);
        clearTimeout(timer);
        timer = window.setTimeout(advance, delay + 5500);
      } catch {
        finish(0);
      }
    }
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (speak) window.speechSynthesis.cancel();
    };
  }, [scene, index, frames.length, voice]);
  return { active, scene, start, stop, failed };
}
