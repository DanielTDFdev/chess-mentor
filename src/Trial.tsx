import { useEffect, useRef, useState } from "react";
import type { Color } from "chess.js";
import { X, Undo2, ArrowRight } from "lucide-react";
import { Board } from "./Board";
import { Engine } from "./engine";
import { replay, result, names } from "./chess";
import { annotate, type Phrase } from "./mentor";
import { Narrator, Reading, type Spoken } from "./Commentary";
import { distinct } from "./guides";

type Line = { move: string; reply?: string };
export function Trial({
  moves,
  orientation,
  best,
  close,
  play,
  initial,
}: {
  moves: string[];
  orientation: Color;
  best?: string;
  close: () => void;
  play: (s: string) => void;
  initial?: string;
}) {
  const [lines, update] = useState<Line[]>(initial ? [{ move: initial }] : []);
  const [index, select] = useState(0);
  const [answer, show] = useState(false);
  const [failure, fail] = useState(false);
  const [spoken, speak] = useState<Spoken>();
  const engine = useRef<Engine | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, edit] = useState(false);
  const line = editing ? undefined : lines[index];
  const game = replay(moves);
  const color = game.turn();
  const own = line ? game.move(line.move) : undefined;
  const fen = game.fen();
  const finished = game.isGameOver();
  useEffect(() => {
    dialog.current?.showModal();
    return () => engine.current?.worker.terminate();
  }, []);
  useEffect(() => {
    fail(false);
    if (!line || line.reply || finished) return;
    const controller = new AbortController();
    const sf = (engine.current ??= new Engine());
    sf.search(fen, controller.signal)
      .then(({ best }) => {
        if (controller.signal.aborted) return;
        replay([best], fen);
        update((items) =>
          items.map((item) =>
            item === line ? { ...item, reply: best } : item,
          ),
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [line, fen, finished]);
  const counter = answer && line?.reply ? game.move(line.reply) : undefined;
  const last = counter ?? own;
  const info = last ? annotate(last, color) : undefined;
  const phrases: Phrase[] = info
    ? info.phrases.map((p, i) =>
        i
          ? p
          : {
              ...p,
              text: counter
                ? "El rival podría mover su " + names[counter.piece] + "."
                : "Probemos mover tu " + names[own!.piece] + " acá.",
            },
      )
    : [
        {
          text: index
            ? "Probá otra jugada desde la misma posición."
            : "Mové una pieza acá para ver qué podría pasar. Tu partida queda en pausa.",
        },
      ];
  const ending = result(game);
  if (ending && !game.isCheckmate() && !game.isStalemate())
    phrases.push({ text: ending });
  const arrows = spoken
    ? spoken.arrow
      ? [spoken.arrow]
      : []
    : distinct(info?.arrows ?? []);
  function pick(move: string) {
    edit(false);
    const existing = lines.findIndex((l) => l.move === move);
    if (existing !== -1) {
      select(existing);
      show(false);
      return;
    }
    update([...lines.slice(0, index), { move }, ...lines.slice(index + 1)]);
    show(false);
  }
  return (
    <dialog
      ref={dialog}
      className="trial"
      aria-label="Probar jugadas"
      onCancel={close}
    >
      <div className="trial-head">
        <h2>Probar jugadas</h2>
        <button aria-label="Cerrar simulación" onClick={close}>
          <X />
        </button>
      </div>
      <div className="trial-grid">
        <Board
          key={game.fen() + index}
          game={game}
          orientation={orientation}
          assist
          play={!line ? pick : undefined}
          arrows={arrows}
        />
        <div className="trial-panel">
          <div className="choices">
            {[0, 1].map((i) => (
              <button
                key={i}
                disabled={i === 1 && !lines[0]}
                aria-pressed={i === index}
                onClick={() => {
                  edit(false);
                  select(i);
                  show(answer && !!lines[i]?.reply);
                }}
              >
                {i === 0 ? "Opción A" : lines[1] ? "Opción B" : "Probar otra"}
              </button>
            ))}
          </div>
          <div className="trial-note">
            <strong>
              {counter
                ? "Una respuesta posible"
                : own
                  ? "Tu jugada"
                  : "Elegí una jugada"}
            </strong>
            <Narrator
              moves={[]}
              color={color}
              intro={phrases}
              active
              onSpeak={speak}
              startAtReply={false}
            />
          </div>
          <p aria-live="polite">
            <Reading phrases={phrases} current={spoken?.phrase} />
          </p>
          {line && !finished && (
            <button
              className="primary"
              disabled={!line.reply}
              onClick={() => show(!answer)}
            >
              {failure
                ? "No pude calcular la respuesta"
                : !line.reply
                  ? "Pensando…"
                  : answer
                    ? "Volver a mi jugada"
                    : "Ver respuesta del rival"}{" "}
              <ArrowRight />
            </button>
          )}
          {!line && best && !lines.some((l) => l.move === best) && (
            <button className="primary" onClick={() => pick(best)}>
              Probar sugerencia
            </button>
          )}
          {line && (
            <button
              onClick={() => {
                edit(true);
                show(false);
              }}
            >
              <Undo2 />
              Cambiar jugada
            </button>
          )}
          {line && (
            <button onClick={() => play(line.move)}>
              Jugar esta en la partida
            </button>
          )}
          <button onClick={close}>Volver sin jugar</button>
        </div>
      </div>
    </dialog>
  );
}
