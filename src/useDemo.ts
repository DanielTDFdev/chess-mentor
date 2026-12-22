import { selected as usingAlex } from "./alex";
import { useDiscussion } from "./useDiscussion";
import { narrate } from "./voice";
import { useState, useEffect, type RefObject } from "react";
import type { Engine, Analysis } from "./engine";
import { demonstrate, type Scene } from "./demo";

export function useDemo(
  moves: string[],
  analysis: Analysis | undefined,
  engine: RefObject<Engine | null>,
  available: boolean,
  voice: boolean,
  onVoiceError: (error: boolean) => void,
) {
  const [running, run] = useState(false);
  const [frames, setFrames] = useState<Scene[]>([]);
  const [index, seek] = useState(0);
  const [failed, fail] = useState(false);
  const [debating, debate] = useState(false);
  const active = (running || debating) && available;
  const discussion = useDiscussion(frames, engine, active && debating);
  const scene = active
    ? debating
      ? discussion.scene
      : frames[index]
    : undefined;
  const canDiscuss =
    available &&
    !debating &&
    frames.length === 3 &&
    frames[0].game.fen() === analysis?.fen;
  function discuss() {
    run(false);
    discussion.reset();
    debate(true);
  }
  useEffect(() => {
    if (!debating || !voice || !scene || discussion.pending) return;
    return narrate(
      scene.text,
      () => onVoiceError(false),
      () => onVoiceError(true),
    );
  }, [debating, voice, scene?.text, discussion.pending, onVoiceError]);
  function start() {
    fail(false);
    setFrames([]);
    seek(0);
    run(true);
  }
  function stop() {
    debate(false);
    run(false);
  }
  useEffect(() => {
    if (!available) {
      stop();
      fail(false);
    }
  }, [available]);
  useEffect(() => {
    if (!running || !available || !analysis) return;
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
  }, [running, available, analysis, moves, engine]);
  useEffect(() => {
    if (!active) return;
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") stop();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [active]);
  useEffect(() => {
    if (!scene || debating) return;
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
    let cancel: (() => void) | undefined;
    if (voice) {
      clearTimeout(timer);
      const started = performance.now();
      function finish(failed: boolean) {
        if (cancelled) return;
        onVoiceError(failed);
        timer = window.setTimeout(
          advance,
          usingAlex() && !failed
            ? 160
            : Math.max(280, delay - (performance.now() - started)),
        );
      }
      cancel = narrate(
        scene.text,
        () => finish(false),
        () => finish(true),
        frames[index + 1]?.text,
      );
    }
    return () => {
      cancelled = true;
      clearTimeout(timer);
      cancel?.();
    };
  }, [scene, debating, index, frames.length, voice, onVoiceError]);
  return {
    active,
    scene,
    start,
    stop,
    failed,
    canDiscuss,
    discuss,
    discussion,
    debating,
  };
}
