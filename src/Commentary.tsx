import type { Color, Move } from "chess.js";
import { describe } from "./mentor";
import { useEffect, useState, useRef } from "react";
import { Volume2, VolumeX, MoveUpRight, RotateCcw } from "lucide-react";
export function Commentary({
  moves,
  color,
  selected,
  onReview,
  onRepeat,
}: {
  moves: Move[];
  color: Color;
  selected?: Move;
  onReview?: (i: number) => void;
  onRepeat?: (i: number) => void;
}) {
  return (
    <div className="comments" aria-live="polite">
      {moves.map((m, i) => {
        const { label, text } = describe(m, color);
        return (
          <div
            key={m.before}
            className={m.color === color ? "own" : "opponent"}
          >
            <strong>
              {label}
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
            <p>{text}</p>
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

export function Narrator({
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
  intro: string;
  active: boolean;
  onSpeak: (index?: number) => void;
  startAtReply: boolean;
  repeat?: number;
}) {
  const [enabled, set] = useState(false);
  const handled = useRef<number | undefined>(undefined);
  const [failed, setFailed] = useState<number>();
  const supported =
    !!window.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined";
  const first = moves[0],
    second = moves[1];
  const opening = first ? "" : intro;
  useEffect(() => {
    const once = repeat !== undefined && handled.current !== repeat;
    if (!supported || (!enabled && !once) || !active) return;
    if (once) handled.current = repeat;
    let cancelled = false;
    function speak(index: number) {
      const m = index === 0 ? first : second;
      const words = m
        ? (m.color === color ? "Moviste" : "El rival movió") +
          " de " +
          m.from +
          " a " +
          m.to +
          ". " +
          describe(m, color).text
        : opening;
      const speech = new SpeechSynthesisUtterance(words);
      speech.lang = "es-AR";
      speech.rate = 0.96;
      speech.onstart = () => {
        if (!cancelled && m) onSpeak(index);
      };
      speech.onend = () => {
        if (cancelled) return;
        if (!once && index === 0 && second) speak(1);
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
    speak((once || startAtReply) && second ? 1 : 0);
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
