import type { Color, Move } from "chess.js";
import { describe } from "./mentor";
import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
export function Commentary({ moves, color }: { moves: Move[]; color: Color }) {
  return (
    <div className="comments" aria-live="polite">
      {moves.map((m) => {
        const { label, text } = describe(m, color);
        return (
          <div
            key={m.before}
            className={m.color === color ? "own" : "opponent"}
          >
            <strong>{label}</strong>
            <p>{text}</p>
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
}: {
  moves: Move[];
  color: Color;
  intro: string;
  active: boolean;
}) {
  const [enabled, set] = useState(false);
  const supported =
    !!window.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined";
  const words = moves
    .map((m) => {
      const from = m.color === color ? "Moviste" : "El rival movió";
      return (
        from + " de " + m.from + " a " + m.to + ". " + describe(m, color).text
      );
    })
    .join(" ");
  const message = words || intro;
  useEffect(() => {
    if (!supported || !enabled || !active || !message) return;
    const speech = new SpeechSynthesisUtterance(message);
    speech.lang = "es-AR";
    speech.rate = 0.96;
    speech.onerror = (e) => {
      if (!["canceled", "interrupted"].includes(e.error)) set(false);
    };
    window.speechSynthesis.speak(speech);
    return () => window.speechSynthesis.cancel();
  }, [message, enabled, active, supported]);
  if (!supported) return null;
  return (
    <button
      type="button"
      className="listen"
      aria-pressed={enabled}
      onClick={() => set(!enabled)}
    >
      {enabled ? <VolumeX /> : <Volume2 />}
      {enabled ? "Silenciar voz" : "Escuchar"}
    </button>
  );
}
