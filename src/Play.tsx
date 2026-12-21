import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  UserRound,
  Lightbulb,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  History,
  Undo2,
  ArrowDownUp,
  Plus,
  ScanEye,
  MessageCircleQuestion,
  ChevronDown,
} from "lucide-react";
import { type Color, type Square } from "chess.js";
import { Board, Piece } from "./Board";
import { Engine, levels, type Analysis } from "./engine";
import { hint, names, replay, result, risks, san, side } from "./chess";
import { sound, type Match } from "./storage";
import type { Dispatch, SetStateAction } from "react";

const questions = [
  "¿Qué debería estar pensando ahora?",
  "¿Qué está intentando hacer mi rival?",
  "¿Por qué esta jugada es mala?",
];
export function Play({
  match,
  save,
  newGame,
  audio,
  active,
}: {
  match: Match;
  save: Dispatch<SetStateAction<Match>>;
  newGame: () => void;
  audio: boolean;
  active: boolean;
}) {
  const { moves, color, level, assist } = match;
  const [flip, rotate] = useState(false),
    [cursor, seek] = useState<number>(),
    [analysis, report] = useState<Analysis>(),
    [error, fail] = useState(false);
  const [step, setStep] = useState(0),
    [question, ask] = useState(-1),
    [review, note] = useState(""),
    [warning, warn] = useState(false);
  const count = moves.length,
    index = cursor ?? count,
    live = index === count;
  const game = useMemo(() => replay(moves), [moves]);
  const shown = live ? game : replay(moves.slice(0, index));
  const history = game.history({ verbose: true }),
    last = history[index - 1];
  const orientation = flip ? (color === "w" ? "b" : "w") : color;
  const end = result(game),
    mine = game.turn() === color;
  const analyzed = analysis?.fen === game.fen() ? analysis : undefined;
  const audioRef = useRef(audio);
  audioRef.current = audio;
  const engine = useRef<Engine | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => () => engine.current?.worker.terminate(), []);
  useEffect(() => {
    const box = scroll.current;
    if (box) box.scrollTop = Math.max(0, (Math.ceil(index / 2) - 2) * 36);
  }, [index]);
  useEffect(() => {
    if (end || !active) return;
    const controller = new AbortController(),
      signal = controller.signal;
    async function think() {
      const sf = (engine.current ??= new Engine());
      const a = await sf.search(game.fen(), signal);
      if (signal.aborted) return;
      report(a);
      if (mine) return;
      const risk = risks(game, color).find((r) => r.capture);
      const hasPrevious = game.history().length > 0;
      const evaluated =
        analysis &&
        analysis.fen === game.history({ verbose: true }).at(-1)?.before;
      const loss = evaluated
        ? (analysis.score - a.score) * (color === "w" ? 1 : -1)
        : 0;
      const bad = loss >= 1 || !!risk;
      warn(bad);
      note(
        !hasPrevious
          ? ""
          : (loss >= 1
              ? "La evaluación empeoró " +
                (loss > 50
                  ? "de forma decisiva"
                  : loss.toFixed(1) + " puntos") +
                ". "
              : "") +
              (risk
                ? "El rival podía capturar tu " +
                  names[risk.type] +
                  " de " +
                  risk.square +
                  " desde " +
                  risk.capture!.from +
                  ". "
                : a.line.length
                  ? "El motor consideró " +
                    san(replay([a.line[0]], game.fen()).history()[0]) +
                    " como respuesta. "
                  : "") +
              (!bad
                ? evaluated
                  ? "No detecté una pérdida clara en este análisis."
                  : "No hay una evaluación previa para comparar."
                : "Revisá la posición anterior antes de seguir."),
      );
      const reply = await sf.search(game.fen(), signal, level);
      await new Promise((r) => setTimeout(r, 420));
      if (signal.aborted) return;
      const m = replay([reply.best], game.fen()).history({ verbose: true })[0];
      if (audioRef.current) sound(!!m.captured);
      save((prev) =>
        prev === match ? { ...prev, moves: [...moves, m.lan] } : prev,
      );
    }
    think().catch(() => {
      if (!signal.aborted) fail(true);
    });
    return () => controller.abort();
  }, [match, end, active]);
  function reset() {
    ask(-1);
    setStep(0);
  }
  function jump(i: number) {
    seek(i === count ? undefined : i);
    reset();
  }
  function undo() {
    const remove = mine ? 2 : 1;
    save({ ...match, moves: moves.slice(0, -remove) });
    seek(undefined);
    reset();
    note("");
    warn(false);
  }
  function play(s: string) {
    const m = replay([s], game.fen()).history({ verbose: true })[0];
    if (audio) sound(!!m.captured);
    save({ ...match, moves: [...moves, s] });
    reset();
    warn(false);
    note("");
  }
  const ready = live && !end && mine && !error;
  const dangers = risks(shown, color),
    target = dangers.find((r) => r.attack);
  const threat = target
    ? "Tu " +
      names[target.type] +
      " de " +
      target.square +
      " está sin defensa y bajo ataque desde " +
      target.attack +
      ". Revisá si podés moverlo o protegerlo."
    : "";
  const advice = step && ready ? hint(game, analyzed, step) : undefined;
  let title = "Controlá el centro",
    text =
      "Empezá con un peón central para abrir líneas y darles espacio a tus piezas.";
  let mark: Square | undefined;
  if (count) {
    title = "Prepará tu jugada";
    text =
      "Antes de mover, buscá jaques, capturas y amenazas. Revisá qué dejarías sin defender.";
  }
  if (assist && warning) {
    title = "Revisemos tu jugada";
    text = review;
  }
  if (assist && target) {
    title = "Pieza en peligro";
    text = threat;
    mark = target.square;
  }
  if (game.inCheck()) {
    title = "Estás en jaque";
    text =
      "Buscá una salida para tu rey, interponé una pieza o capturá al atacante.";
  }
  if (!assist) {
    title = "Práctica libre";
    text =
      "Las sugerencias automáticas están desactivadas. Podés pedir ayuda cuando quieras.";
  }
  if (question === 0) {
    title = "Antes de mover";
    text =
      threat ||
      "¿Está seguro tu rey? Buscá jaques y capturas. " +
        (dangers.length
          ? "Sin defensa: " + dangers.map((p) => p.square).join(", ") + "."
          : "Todas tus piezas, salvo el rey, tienen cobertura.");
  }
  if (question === 1) {
    title = "Plan del rival";
    const attacks = game
      .board()
      .flat()
      .filter(
        (p) =>
          p &&
          p.color === color &&
          last &&
          game.attackers(p.square, last.color).includes(last.to),
      )
      .map((p) => p!.square);
    text =
      threat ||
      (last
        ? "La última jugada fue " +
          san(last.san) +
          ". " +
          (game.inCheck()
            ? "Te dio jaque."
            : attacks.length
              ? "La pieza que movió ataca " +
                attacks.join(", ") +
                ". Revisá las defensas."
              : "No veo ataques sobre piezas tuyas sin defensa. Eso no descarta otras amenazas.")
        : "El rival todavía no movió. Observá cómo disputa el centro.");
  }
  if (question === 2) {
    title = "Tu última jugada";
    text = review || "Todavía no tengo un análisis de tu última jugada.";
  }
  if (advice) {
    title = step === 4 ? "Mejor jugada" : "Pista " + step + " de 3";
    text = advice.text;
    mark = advice.mark;
  }
  if (!mine) {
    title = "Stockfish está pensando";
    text =
      "Observá qué casillas controlás y qué podría cambiar con la respuesta.";
  }
  if (end) {
    title = "Fin de la partida";
    text = end;
  }
  if (!live) {
    title = "Revisión de la partida";
    text = "Volvé al último movimiento para seguir jugando.";
  }
  if (error) {
    title = "Motor no disponible";
    text = "No pude cargar Stockfish. Revisá tu conexión y recargá la página.";
  }
  const score = game.isCheckmate()
    ? mine
      ? color === "w"
        ? -100
        : 100
      : color === "w"
        ? 100
        : -100
    : end
      ? 0
      : (analyzed?.score ?? 0);
  function player(c: Color) {
    const me = c === color;
    return (
      <div className="player">
        <span className={"avatar " + (me ? "me" : "")}>
          {me ? <UserRound /> : <Bot />}
        </span>
        <strong>{me ? "Vos" : "Stockfish"}</strong>
        {!me && <small>{levels[level]}</small>}
        <div className="taken">
          {history
            .slice(0, index)
            .filter((m) => m.color === c && m.captured)
            .map((m, i) => (
              <Piece key={i} id={(c === "w" ? "b" : "w") + m.captured} />
            ))}
        </div>
        <span className="color">
          <i className={c} />
          {side(c)}
        </span>
      </div>
    );
  }
  return (
    <>
      <div className="heading">
        <h1>Partida asistida</h1>
        <span className="status">
          <i />
          {end
            ? "Finalizada"
            : !live
              ? "Revisión"
              : mine
                ? "Tu turno"
                : "Turno rival"}
        </span>
        <button className="primary" onClick={newGame}>
          <Plus />
          Nueva partida
        </button>
      </div>
      <div className="layout">
        <div className="table">
          {player(orientation === "w" ? "b" : "w")}
          <div className="frame">
            <div
              className="evaluation"
              title="Evaluación de la partida actual, desde las blancas"
            >
              <div
                style={{
                  height: 50 + 45 * Math.tanh(score / 5) + "%",
                  [orientation === "w" ? "bottom" : "top"]: 0,
                }}
              />
              <b style={{ [orientation === "w" ? "bottom" : "top"]: 6 }}>
                {!analyzed && !end
                  ? "…"
                  : Math.abs(score) > 50
                    ? "M"
                    : score.toFixed(1)}
              </b>
            </div>
            <Board
              key={shown.fen() + orientation}
              game={shown}
              orientation={orientation}
              play={ready ? play : undefined}
              mark={ready ? mark : undefined}
              arrow={advice?.arrow}
              assist={assist}
            />
          </div>
          {player(orientation)}
        </div>
        <aside>
          <section className="mentor">
            <div className="intro">
              <h2>
                <Sparkles />
                Tu mentor
              </h2>
              <h3>{title}</h3>
              <p aria-live="polite">{text}</p>
            </div>
            <div className="help">
              <button
                disabled={!ready}
                onClick={() => {
                  ask(-1);
                  setStep(Math.min(step + 1, 4));
                }}
              >
                <Lightbulb />
                {step === 3 ? "Ver solución" : "Dame una pista"}
              </button>
              <button
                disabled={!ready}
                aria-label="Mostrar mejor jugada"
                onClick={() => {
                  ask(-1);
                  setStep(step === 4 ? 0 : 4);
                }}
              >
                <ScanEye />
                {step === 4 ? "Ocultar jugada" : "Mejor jugada"}
              </button>
            </div>
            <details>
              <summary>
                <MessageCircleQuestion />
                Preguntale al mentor
                <ChevronDown />
              </summary>
              {questions.map((q, i) => (
                <button
                  key={q}
                  disabled={!ready}
                  onClick={(e) => {
                    setStep(0);
                    ask(i);
                    e.currentTarget.closest("details")!.open = false;
                  }}
                >
                  {q}
                </button>
              ))}
            </details>
          </section>
          <section className="history">
            <h2>
              <History />
              Historial de jugadas
            </h2>
            <div className="columns">
              <span>#</span>
              <span>Blancas</span>
              <span>Negras</span>
            </div>
            <div className="rows" ref={scroll}>
              {!count ? (
                <div className="empty">Todavía no hay jugadas</div>
              ) : (
                history.map((m, i) =>
                  i % 2 ? null : (
                    <div className="row" key={i}>
                      <span>{1 + i / 2}.</span>
                      {[m, history[i + 1]].map(
                        (v, j) =>
                          v && (
                            <button
                              key={j}
                              className={index === i + j + 1 ? "active" : ""}
                              onClick={() => jump(i + j + 1)}
                            >
                              {san(v.san)}
                            </button>
                          ),
                      )}
                    </div>
                  ),
                )
              )}
            </div>
            <div className="controls">
              {[ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight].map(
                (Icon, i) => (
                  <button
                    key={i}
                    aria-label={
                      ["Inicio", "Anterior", "Siguiente", "Última"][i]
                    }
                    disabled={i < 2 ? !index : live}
                    onClick={() => jump([0, index - 1, index + 1, count][i])}
                  >
                    <Icon />
                  </button>
                ),
              )}
            </div>
          </section>
          <div className="tools">
            <button
              disabled={!live || count <= (color === "b" ? 1 : 0)}
              onClick={undo}
            >
              <Undo2 />
              Deshacer
            </button>
            <button onClick={() => rotate(!flip)}>
              <ArrowDownUp />
              Girar tablero
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}
