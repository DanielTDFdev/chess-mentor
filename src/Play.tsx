import { Trial } from "./Trial";
import { distinct, moveGuides, opening, solution } from "./guides";
import { annotate, route, type Arrow, type Phrase } from "./mentor";
import { ArrowKey } from "./Arrows";
import { useSaved } from "./storage";
import { Commentary, Reading, Narrator, type Spoken } from "./Commentary";
import {
  modeOf,
  modes,
  modeNames,
  selection,
  caution,
  explain,
} from "./mentor";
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
  "¿Qué cambió con su jugada?",
  "¿Qué logré con mi jugada?",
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
  const { moves, color, level } = match;
  const mode = modeOf(match),
    learn = mode === "Aprender",
    solo = mode === "Jugar";
  const [visible, toggle] = useSaved("guides", true);
  const [repeat, setRepeat] = useState<number>();
  const sequence = useRef(0);
  const [speaking, setSpeaking] = useState<Spoken>();
  const [boardReset, resetSelection] = useState(0);
  const [chosen, choose] = useState<Square>();
  const [candidate, propose] = useState("");
  const [response, setResponse] = useState("");
  const [warning, warn] = useState("");
  const [flip, rotate] = useState(false),
    [cursor, seek] = useState<number>(),
    [analysis, report] = useState<Analysis>(),
    [error, fail] = useState(false);
  const [trial, tryMoves] = useState(false);
  const [step, setStep] = useState(0),
    [question, ask] = useState(-1),
    [review, note] = useState("");
  const count = moves.length,
    index = cursor ?? count,
    live = index === count;
  const game = useMemo(() => replay(moves), [moves]);
  const shown = live ? game : replay(moves.slice(0, index));
  const history = useMemo(() => game.history({ verbose: true }), [game]),
    last = history[index - 1];
  const orientation = flip ? (color === "w" ? "b" : "w") : color;
  const end = result(game),
    mine = game.turn() === color;
  // Only release the exact position the player just reviewed. Reloading or
  // undoing and replaying the same move must start a fresh pause.
  const [released, release] = useState<Match>();
  const waiting = learn && !mine && !end && count > 0 && released !== match;
  const paused = waiting && live && !error;
  const analyzed = analysis?.fen === game.fen() ? analysis : undefined;
  const audioRef = useRef(audio);
  audioRef.current = audio;
  const engine = useRef<Engine | null>(null);
  const boardFrame = useRef<HTMLDivElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => () => engine.current?.worker.terminate(), []);
  useEffect(() => {
    const box = scroll.current;
    if (box) box.scrollTop = Math.max(0, (Math.ceil(index / 2) - 2) * 36);
  }, [index]);
  useEffect(() => {
    if (end || waiting || !active || (mine && solo)) return;
    const controller = new AbortController(),
      signal = controller.signal;
    async function think() {
      const sf = (engine.current ??= new Engine());
      if (mine) {
        const a = analyzed ?? (await sf.search(game.fen(), signal));
        if (signal.aborted) return;
        report(a);
        if (candidate) {
          const m = replay([candidate], game.fen()).history({
            verbose: true,
          })[0];
          const next = await sf.search(m.after, signal);
          if (signal.aborted) return;
          const message = caution(m, a, next, mode);
          if (message) {
            warn(message);
            setResponse(next.best);
          } else commit(candidate);
        }
        return;
      }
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
      if (!signal.aborted) {
        propose("");
        fail(true);
      }
    });
    return () => controller.abort();
  }, [match, end, active, candidate, waiting]);
  function reset() {
    setRepeat(undefined);
    ask(-1);
    setStep(0);
    choose(undefined);
    propose("");
    warn("");
    setResponse("");
  }
  function jump(i: number) {
    if (chosen) resetSelection((n) => n + 1);
    seek(i === count ? undefined : i);
    reset();
  }
  function reviewMove(i: number, withVoice = false) {
    jump(index - recent.length + 1 + i);
    if (withVoice) setRepeat(++sequence.current);
    const board = boardFrame.current;
    if (board && board.getBoundingClientRect().top < 0)
      board.scrollIntoView({ block: "center" });
  }
  function exitTrial() {
    tryMoves(false);
    requestAnimationFrame(() => {
      const frame = boardFrame.current;
      if (frame && frame.getBoundingClientRect().top < 0)
        frame.scrollIntoView({ block: "center" });
    });
  }
  function undo() {
    release(undefined);
    const remove = mine ? 2 : 1;
    save({ ...match, moves: moves.slice(0, -remove) });
    seek(undefined);
    reset();
    note("");
  }
  function play(s: string) {
    reset();
    if (solo || replay([...moves, s]).isGameOver()) commit(s);
    else propose(s);
  }
  function commit(s: string) {
    const m = replay([s], game.fen()).history({ verbose: true })[0];
    if (audioRef.current) sound(!!m.captured);
    save({ ...match, moves: [...moves, s] });
    note(warning);
    reset();
  }
  const preview =
    learn && warning && candidate && response
      ? replay([candidate], game.fen())
      : undefined;
  const counter = preview
    ? replay([response], preview.fen()).history({ verbose: true })[0]
    : undefined;
  const ready = active && live && !end && mine && !error && !candidate;
  const showNotes = !!end || learn;
  const recent = history.slice(
    Math.max(0, index - (live && last?.color !== color ? 2 : 1)),
    index,
  );
  const dangers = learn ? risks(shown, color) : [],
    target = dangers.find((r) => r.attack);
  const threat = target
    ? "Ojo con tu " +
      names[target.type] +
      ". " +
      (target.attack
        ? "El rival ataca esa pieza con su " +
          names[shown.get(target.attack)!.type] +
          ". "
        : "") +
      "Ninguna de tus otras piezas la protege."
    : "";
  const advice = step && ready ? hint(game, analyzed, step) : undefined;
  const selected =
    chosen &&
    learn &&
    ready &&
    !step &&
    question < 0 &&
    shown.get(chosen)?.color === color
      ? selection(game, chosen)
      : undefined;
  const showGuides = visible || repeat !== undefined;
  const focus =
    repeat !== undefined
      ? last
      : question === 2
        ? history.at(-2)
        : question < 0 && speaking?.index !== undefined
          ? recent[speaking.index]
          : last;
  let arrows: Arrow[] = [];
  if (learn && !error) {
    if (advice) arrows = solution(advice.arrow);
    else if (showGuides) {
      if (candidate)
        arrows = [
          route(
            candidate.slice(0, 2) as Square,
            candidate.slice(2, 4) as Square,
            "own",
          ),
        ];
      else if (selected && question < 0) arrows = distinct(selected.arrows);
      else if (focus) {
        arrows = moveGuides(focus, color, focus === last ? undefined : last);
        if (ready && focus === last && target?.attack && !game.inCheck())
          arrows = distinct([
            route(target.attack, target.square, "attack"),
            ...arrows,
          ]);
      } else if (ready && !count && question < 0) arrows = opening();
    }
  }
  let title = "Controlá el centro",
    text = "Podés empezar con uno de los dos peones del medio.";
  let mark: Square | undefined;
  if (count) {
    title = "Tu próximo paso";
    text =
      count < 7
        ? "¿Hay algún caballo o alfil que todavía no salió? Fijate si puede ayudar en el centro."
        : "¿Qué cambió con la última jugada? Antes de mover, revisá los ataques y las defensas.";
    if (target) {
      title = "Pieza en peligro";
      text = threat;
      mark = target.square;
    }
    if (game.inCheck()) {
      title = "Estás en jaque";
      text =
        "Protegé al rey. ¿Podés moverlo, tapar el ataque o capturar al atacante?";
    }
  }
  if (!learn) {
    title = solo ? "Sin pistas" : "Practicá a tu ritmo";
    text = modes[mode];
    mark = undefined;
  }
  if (selected) {
    title = "Explorá tus opciones";
    text = selected.text;
    mark = undefined;
  }
  if (question === 0) {
    title = "Antes de mover";
    text =
      threat ||
      (dangers.length
        ? "Tu " +
          names[dangers[0].type] +
          " está sin defensa. Fijate si podría quedar bajo ataque."
        : "Tus piezas se protegen entre sí. Fijate si podés atacar alguna del rival.");
  }
  if (question === 1) {
    title = "La jugada del rival";
    text = last
      ? explain(last) + " " + threat
      : "El rival todavía no movió. Observá cómo disputa el centro.";
  }
  if (question === 2) {
    title = "Tu última jugada";
    const own = history.at(-2);
    text = own ? explain(own) + " " + review : "Todavía no hiciste una jugada.";
  }
  if (advice) {
    title = step === 4 ? "Mi sugerencia" : "Pista " + step + " de 3";
    text = advice.text;
    mark = advice.mark;
  }
  if (candidate) {
    title = "Revisando tu jugada…";
    text = "Estoy buscando posibles respuestas del rival.";
  }
  if (paused) {
    title = "Revisá tu jugada";
    text = "El rival espera hasta que toques Continuar.";
  } else if (!mine) {
    title = "Stockfish está pensando";
    text =
      learn && count > 0
        ? "Fijate cómo cambia la posición después de tu movimiento."
        : "Esperá la respuesta del rival.";
  }
  if (end) {
    title = "Fin de la partida";
    text = end + " Tocá una jugada del historial para entenderla.";
  }
  if (!live) {
    title = "Revisión de la partida";
    text = end
      ? "Usá las flechas del historial para recorrer la partida."
      : "Volvé al último movimiento para seguir jugando.";
  }
  if (error) {
    title = "Motor no disponible";
    text = "No pude cargar Stockfish. Revisá tu conexión y recargá la página.";
  }
  let intro: Phrase[] = [{ text, arrow: arrows[0] }];
  if (learn && !error && !advice && !candidate && !end && live && ready) {
    if (question === 1 || question === 2) {
      if (focus) {
        intro = annotate(focus, color).phrases.slice(1);
        const extra = question === 1 ? threat : review;
        if (extra)
          intro.push({
            text: extra,
            arrow:
              question === 1 && target?.attack
                ? route(target.attack, target.square, "attack")
                : undefined,
          });
      }
    } else if (question < 0 && selected?.phrases) intro = selected.phrases;
    else if (question < 0 && !count && !selected) {
      const [king, queen] = opening();
      intro = [
        {
          text: "Probá avanzar dos pasos el peón que está delante de tu rey.",
          arrow: king,
        },
        {
          text: "También podés avanzar el de la dama. Así les abrís camino a tus piezas.",
          arrow: queen,
        },
      ];
    }
  }
  if (speaking && learn) {
    const a = speaking.arrow;
    arrows =
      a && arrows.some((g) => g.from === a.from && g.to === a.to) ? [a] : [];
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
      {trial && ready && learn && (
        <Trial
          moves={moves}
          orientation={orientation}
          best={analyzed?.best}
          initial={step === 4 ? analyzed?.best : undefined}
          close={exitTrial}
          play={(s) => {
            exitTrial();
            resetSelection((n) => n + 1);
            play(s);
          }}
        />
      )}
      {warning && candidate && active && (
        <dialog
          className="warning"
          aria-label="Antes de mover"
          ref={(d) => {
            if (d && !d.open) d.showModal();
          }}
          onCancel={reset}
        >
          <h2>Antes de mover</h2>
          <p>
            Si movés tu {names[game.get(candidate.slice(0, 2) as Square)!.type]}
            …
          </p>
          {preview && counter && (
            <div className="warning-board" inert>
              <Board
                game={preview}
                orientation={orientation}
                assist={false}
                arrows={[
                  route(
                    counter.from,
                    counter.to,
                    counter.captured || counter.san.includes("#")
                      ? "attack"
                      : "rival",
                  ),
                ]}
              />
            </div>
          )}
          <p>{warning}</p>
          <button className="primary" onClick={reset}>
            Pensarlo de nuevo
          </button>
          <button onClick={() => commit(candidate)}>Jugar igual</button>
        </dialog>
      )}
      <div className="heading">
        <h1>{solo ? "Partida libre" : "Partida asistida"}</h1>
        <span className="status">
          <i />
          {end
            ? "Finalizada"
            : !live
              ? "Revisión"
              : mine
                ? "Tu turno"
                : paused
                  ? "En pausa"
                  : "Turno rival"}
        </span>
        <div className="modes" role="group" aria-label="Modo de juego">
          {modeNames.map((name) => (
            <button
              key={name}
              aria-pressed={mode === name}
              disabled={!!candidate}
              onClick={() => {
                if (mode === name) return;
                reset();
                note("");
                save({ ...match, mode: name });
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <button className="primary" onClick={newGame}>
          <Plus />
          Nueva partida
        </button>
      </div>
      <div className="layout">
        <div className="table">
          {player(orientation === "w" ? "b" : "w")}
          <div className="frame" ref={boardFrame}>
            {learn && live && (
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
            )}
            <Board
              key={shown.fen() + orientation + mode + boardReset}
              game={shown}
              orientation={orientation}
              play={ready ? play : undefined}
              mark={ready ? mark : undefined}
              arrows={arrows}
              repeat={repeat}
              assist={learn}
              onSelect={(s) => {
                setRepeat(undefined);
                choose(s);
                if (s) {
                  ask(-1);
                  setStep(0);
                }
              }}
            />
          </div>
          {player(orientation)}
          {learn && (
            <ArrowKey
              arrows={arrows}
              visible={showGuides}
              toggle={() => {
                setRepeat(undefined);
                toggle(!showGuides);
              }}
            />
          )}
        </div>
        <aside>
          <section className={paused ? "mentor paused" : "mentor"}>
            <div
              className={
                "intro" +
                (count || chosen || step || question >= 0 ? " compact" : "")
              }
            >
              <h2>
                <Sparkles />
                {end ? "Revisión" : solo ? "Jugar" : "Tu mentor"}
                {showNotes && (
                  <Narrator
                    onSpeak={setSpeaking}
                    repeat={repeat}
                    startAtReply={
                      learn &&
                      live &&
                      mine &&
                      released?.moves.length === count - 1
                    }
                    moves={
                      learn && (selected || question >= 0 || step) ? [] : recent
                    }
                    color={color}
                    intro={intro}
                    active={
                      active &&
                      !error &&
                      !trial &&
                      !warning &&
                      !candidate &&
                      (mine || paused || !live || !!end)
                    }
                  />
                )}
              </h2>
              <h3>{title}</h3>
              <p aria-live="polite">
                {learn ? (
                  <Reading
                    phrases={intro}
                    current={
                      speaking?.index === undefined
                        ? speaking?.phrase
                        : undefined
                    }
                  />
                ) : (
                  text
                )}
              </p>
            </div>
            {showNotes && index > 0 && (
              <Commentary
                learn={learn}
                speaking={speaking}
                moves={recent}
                color={color}
                selected={
                  learn && showGuides && !chosen && !step && !candidate
                    ? focus
                    : undefined
                }
                onReview={
                  learn && !candidate && visible ? reviewMove : undefined
                }
                onRepeat={
                  learn &&
                  !candidate &&
                  !error &&
                  (mine || paused || !live || !!end)
                    ? (i) => reviewMove(i, true)
                    : undefined
                }
              />
            )}
            {paused && (
              <button
                className="primary continue-turn"
                onClick={() => {
                  setRepeat(undefined);
                  release(match);
                  const board = boardFrame.current;
                  if (board && board.getBoundingClientRect().top < 0)
                    board.scrollIntoView({ block: "center" });
                }}
              >
                Continuar <ChevronRight />
              </button>
            )}
            {showNotes && index > 0 && live && count > 2 && !paused && (
              <small className="history-tip">
                Tocá una jugada del historial para volver a su explicación.
              </small>
            )}
            {end && live && count > 1 && (
              <button className="primary replay" onClick={() => jump(1)}>
                Revisar desde la primera jugada
              </button>
            )}
            {!live && (
              <button className="primary replay" onClick={() => jump(count)}>
                {end ? "Volver al final" : "Volver a la partida"}
              </button>
            )}
            {learn && live && !end && !paused && (
              <>
                <button
                  className="try-moves"
                  disabled={!ready}
                  onClick={() => {
                    setRepeat(undefined);
                    tryMoves(true);
                  }}
                >
                  <ScanEye />
                  Probar jugadas
                </button>
                <div className="help">
                  <button
                    disabled={!ready}
                    onClick={() => {
                      setRepeat(undefined);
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
                      setRepeat(undefined);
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
                        setRepeat(undefined);
                        ask(i);
                        e.currentTarget.closest("details")!.open = false;
                      }}
                    >
                      {q}
                    </button>
                  ))}
                </details>
              </>
            )}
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
              disabled={
                !!candidate || !live || count <= (color === "b" ? 1 : 0)
              }
              onClick={undo}
            >
              <Undo2 />
              Deshacer
            </button>
            <button
              onClick={() => {
                choose(undefined);
                rotate(!flip);
              }}
            >
              <ArrowDownUp />
              Girar tablero
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}
