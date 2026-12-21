import type { Color, Move } from "chess.js";
import { describe, type Phrase, type Arrow } from "./mentor";
import { Fragment, useLayoutEffect, useState, useRef } from "react";
import { Volume2, VolumeX, MoveUpRight, RotateCcw } from "lucide-react";
export function Reading({
  phrases,
  current,
}: {
  phrases: Phrase[];
  current?: number;
}) {
  const highlight = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const line = highlight.current;
    if (
      line &&
      window.matchMedia("(max-width: 840px)").matches &&
      line.getBoundingClientRect().bottom > window.innerHeight
    )
      line.scrollIntoView({ block: "nearest" });
  }, [current, phrases[current ?? -1]?.text]);
  return phrases.map(({ text }, i) => (
    <Fragment key={i}>
      {i > 0 && " "}
      <span
        ref={i === current ? highlight : undefined}
        className={i === current ? "reading-now" : undefined}
      >
        {text}
      </span>
    </Fragment>
  ));
}

export function Commentary({
  learn,
  speaking,
  moves,
  color,
  selected,
  onReview,
  onRepeat,
}: {
  learn: boolean;
  speaking?: Spoken;
  moves: Move[];
  color: Color;
  selected?: Move;
  onReview?: (i: number) => void;
  onRepeat?: (i: number) => void;
}) {
  return (
    <div className="comments" aria-live="polite">
      {moves.map((m, i) => {
        const { label, text, phrases } = describe(m, color);
        return (
          <div
            key={m.before}
            className={m.color === color ? "own" : "opponent"}
          >
            <strong>
              {learn ? label : label + " " + m.from + " → " + m.to}
              {onReview && (
                <button
                  className="review-arrows"
                  aria-label={"Ver flechas de " + label}
                  aria-pressed={m === selected}
                  onClick={() => onReview(i)}
                >
                  <MoveUpRight />
                  {m === selected ? "En tablero" : "Ver flechas"}
                </button>
              )}
            </strong>
            <p>
              {learn ? (
                <Reading
                  phrases={phrases}
                  current={speaking?.index === i ? speaking.phrase : undefined}
                />
              ) : (
                text
              )}
            </p>
            {onRepeat && (
              <button
                className="repeat-voice"
                aria-label={"Volver a escuchar · " + label}
                onClick={() => onRepeat(i)}
              >
                <RotateCcw />
                Volver a escuchar
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export type Spoken = { phrase: number; index?: number; arrow?: Arrow };
export function Narrator({
  enabled,
  set,
  moves,
  color,
  intro,
  active,
  onSpeak,
  startAtReply,
  repeat,
}: {
  moves: Move[];
  color: Color;
  intro: Phrase[];
  enabled: boolean;
  set: (value: boolean) => void;
  active: boolean;
  onSpeak: (step?: Spoken) => void;
  startAtReply: boolean;
  repeat?: number;
}) {
  const handled = useRef<number | undefined>(undefined);
  const [failed, setFailed] = useState<number>();
  const supported =
    !!window.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined";
  const first = moves[0],
    second = moves[1];
  // Identical phrases must not restart speech on a board redraw.
  const opening = first ? "" : JSON.stringify(intro);
  useLayoutEffect(() => {
    const once = repeat !== undefined && handled.current !== repeat;
    if (!supported || (!enabled && !once) || !active) return;
    if (once) handled.current = repeat;
    let cancelled = false;
    const queue = first
      ? [first, second].flatMap((move, index) => {
          if (!move || (!index && second && (once || startAtReply))) return [];
          return describe(move, color).phrases.map((p, phrase) => ({
            ...p,
            index,
            phrase,
          }));
        })
      : (JSON.parse(opening) as Phrase[]).map((p, phrase) => ({
          phrase,
          ...p,
          index: undefined,
        }));
    function speak(position: number) {
      const { text, index, arrow, phrase } = queue[position];
      const speech = new SpeechSynthesisUtterance(text);
      speech.lang = "es-AR";
      speech.rate = 0.96;
      onSpeak({ index, arrow, phrase });
      speech.onend = () => {
        if (cancelled) return;
        if (position + 1 < queue.length) speak(position + 1);
        else onSpeak();
      };
      speech.onerror = () => {
        if (!cancelled) {
          onSpeak();
          if (once) setFailed(repeat);
          else set(false);
        }
      };
      window.speechSynthesis.speak(speech);
    }
    if (queue.length) speak(0);
    return () => {
      cancelled = true;
      window.speechSynthesis.cancel();
      onSpeak();
    };
  }, [
    first,
    second,
    color,
    opening,
    enabled,
    active,
    supported,
    onSpeak,
    startAtReply,
    repeat,
  ]);
  if (repeat !== undefined && (!supported || failed === repeat))
    return (
      <span role="status" className="no-voice">
        Voz no disponible
      </span>
    );
  if (!supported) return null;
  return (
    <button
      type="button"
      className="listen"
      aria-label={enabled ? "Silenciar voz" : "Escuchar"}
      aria-pressed={enabled}
      onClick={() => set(!enabled)}
    >
      {enabled ? <VolumeX /> : <Volume2 />}
      {enabled ? "Silenciar voz" : "Escuchar"}
    </button>
  );
}
