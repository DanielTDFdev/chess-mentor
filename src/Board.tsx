import { useRef, useState, type PointerEvent } from "react";
import { type Chess, type Color, type Square, SQUARES } from "chess.js";
import { names, side } from "./chess";
export function Piece({ id }: { id: string }) {
  return (
    <svg className="piece" viewBox="0 0 40 40" aria-hidden>
      <use href={"./pieces.svg#" + id} />
    </svg>
  );
}
type Props = {
  game: Chess;
  orientation: Color;
  play?: (s: string) => void;
  mark?: Square;
  arrow?: readonly Square[];
  assist: boolean;
  onSelect?: (s?: Square) => void;
};
export function Board({
  game,
  orientation,
  play,
  mark,
  arrow,
  assist,
  onSelect,
}: Props) {
  const [selected, setSelected] = useState<Square>();
  function select(s?: Square) {
    setSelected(s);
    onSelect?.(s);
  }
  const [promo, promote] = useState("");
  const [drag, setDrag] = useState<{ x: number; y: number }>();
  const start = useRef<{
    x: number;
    y: number;
    from: Square;
    old?: Square;
  } | null>(null);
  const squares = orientation === "w" ? SQUARES : [...SQUARES].reverse();
  const moves = selected ? game.moves({ square: selected, verbose: true }) : [];
  const last = game.history({ verbose: true }).at(-1);
  function move(to: Square) {
    const m = moves.find((m) => m.to === to);
    if (m) {
      if (m.promotion) promote(m.from + to);
      else play?.(m.lan);
    }
    select(undefined);
  }
  function down(e: PointerEvent<HTMLButtonElement>, s: Square) {
    if (!play || !e.isPrimary || e.button !== 0) return;
    if (game.get(s)?.color !== game.turn()) {
      move(s);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY, from: s, old: selected };
    select(s);
  }
  function up(e: PointerEvent) {
    const a = start.current;
    if (!a || !e.isPrimary) return;
    const dest = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest("button")?.dataset.square as Square | undefined;
    if (dest && dest !== a.from) move(dest);
    else if (a.old === a.from && !drag) select(undefined);
    start.current = null;
    setDrag(undefined);
  }
  const coord = (s: Square) => [
    (squares.indexOf(s) % 8) + 0.5,
    Math.floor(squares.indexOf(s) / 8) + 0.5,
  ];
  return (
    <div
      className="board"
      onPointerMove={(e) => {
        const a = start.current;
        if (
          a &&
          e.isPrimary &&
          Math.hypot(e.clientX - a.x, e.clientY - a.y) > 5
        )
          setDrag({ x: e.clientX - a.x, y: e.clientY - a.y });
      }}
      onPointerUp={up}
      onPointerCancel={() => {
        start.current = null;
        setDrag(undefined);
      }}
    >
      {squares.map((s, i) => {
        const p = game.get(s),
          dark = (i + Math.floor(i / 8)) % 2;
        const check =
          p?.type === "k" && p.color === game.turn() && game.inCheck();
        const active = selected === s;
        const animate = last?.to === s && !drag;
        return (
          <button
            key={s}
            data-square={s}
            aria-label={
              s + (p ? " " + names[p.type] + " " + side(p.color) : "")
            }
            className={
              "cell " +
              (dark ? "dark " : "") +
              (check
                ? "check"
                : active || mark === s
                  ? "selected"
                  : last && (last.to === s || last.from === s)
                    ? "recent"
                    : "")
            }
            onPointerDown={(e) => down(e, s)}
            onClick={(e) => {
              if (e.detail === 0 && play)
                game.get(s)?.color === game.turn() ? select(s) : move(s);
            }}
          >
            {i % 8 === 0 && <small>{s[1]}</small>}
            {i > 55 && <small className="file">{s[0]}</small>}
            {p && (
              <span
                className={animate ? "arrive" : ""}
                style={
                  active && drag
                    ? {
                        transform:
                          "translate(" + drag.x + "px," + drag.y + "px)",
                        zIndex: 5,
                      }
                    : animate
                      ? {
                          translate:
                            (coord(last.from)[0] - coord(s)[0]) * 100 +
                            "% " +
                            (coord(last.from)[1] - coord(s)[1]) * 100 +
                            "%",
                        }
                      : {}
                }
              >
                <Piece id={p.color + p.type} />
              </span>
            )}
            {assist && moves.some((m) => m.to === s) && (
              <i className={p ? "ring" : ""} />
            )}
          </button>
        );
      })}
      {arrow && (
        <svg className="arrow" viewBox="0 0 8 8">
          <defs>
            <marker
              id="tip"
              markerWidth="3"
              markerHeight="3"
              orient="auto"
              refX="2.5"
              refY="1.5"
            >
              <path fill="#f99b23" d="M0 0L3 1.5 0 3Z" />
            </marker>
          </defs>
          <path
            d={
              "M" + coord(arrow[0]).join(" ") + "L" + coord(arrow[1]).join(" ")
            }
            stroke="#f99b23"
            strokeWidth=".16"
            markerEnd="url(#tip)"
          />
        </svg>
      )}
      {promo && (
        <div className="promotion">
          {["q", "r", "b", "n"].map((t) => (
            <button
              key={t}
              aria-label={names[t as keyof typeof names]}
              onClick={() => {
                promote("");
                play?.(promo + t);
              }}
            >
              <Piece id={game.turn() + t} />
            </button>
          ))}
          <button onClick={() => promote("")}>Cancelar</button>
        </div>
      )}
    </div>
  );
}
