import {
  Chess,
  SQUARES,
  type Move,
  type Square,
  type Color,
  type PieceSymbol,
} from "chess.js";
import { names, san, risks } from "./chess.ts";
import type { Analysis } from "./engine.ts";

export const modes = {
  Aprender: "Te explico cada jugada. El rival espera a que toques Continuar.",
  Practicar: "Te aviso solo si una jugada puede costarte mucho.",
  Jugar: "Jugás sin ayuda. Cuando termine la partida, la revisamos juntos.",
};
export type Mode = keyof typeof modes;
export const modeNames = Object.keys(modes) as Mode[];
export const modeOf = (match: { mode?: Mode }) => match.mode ?? "Aprender";
const center: Square[] = ["d4", "e4", "d5", "e5"];
const worth = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const piece = (t: PieceSymbol) =>
  (t === "q" || t === "r" ? "la " : "el ") + names[t];
const list = (items: string[]) =>
  items.length > 1
    ? items.slice(0, -1).join(", ") + " y " + items.at(-1)
    : items[0];
const controls = (g: Chess, from: Square, c: Color) =>
  SQUARES.filter((s) => g.attackers(s, c).includes(from));

// Describe observable effects, never an assumed plan or a verdict on move quality.
export type ArrowKind = "own" | "rival" | "attack" | "cover" | "solution";
export type Arrow = { from: Square; to: Square; kind: ArrowKind };
export const route = (from: Square, to: Square, kind: ArrowKind): Arrow => ({
  from,
  to,
  kind,
});
export type Phrase = { text: string; arrow?: Arrow };
export function annotate(m: Move, color: Color) {
  const before = new Chess(m.before),
    after = new Chess(m.after);
  const kind = m.color === color ? "own" : "rival";
  const movement = [route(m.from, m.to, kind)];
  const effects: { text: string; arrows: Arrow[]; phrases: Phrase[] }[] = [];
  function add(
    text: string,
    arrows: Arrow[] = [],
    say?: (a: Arrow, i: number) => string,
  ) {
    const phrases =
      arrows.length < 2
        ? [{ text, arrow: arrows[0] ?? movement[0] }]
        : arrows.map((arrow, i) => ({
            arrow,
            text: say
              ? say(arrow, i)
              : (i === 0 ? text + " Desde " : "También desde ") +
                arrow.from +
                " se ataca " +
                arrow.to +
                ".",
          }));
    effects.push({ text, arrows, phrases });
  }
  const coverage = (targets: Square[]) =>
    targets.map((to) => route(m.to, to, "cover"));
  function finish(limit = effects.length) {
    const included = effects.slice(0, limit);
    return {
      phrases: [
        {
          text:
            (m.color === color ? "Moviste" : "El rival movió") +
            " de " +
            m.from +
            " a " +
            m.to +
            ".",
          arrow: movement[0],
        },
        ...included.flatMap((e) => e.phrases),
      ],
      text: included.map((e) => e.text).join(" "),
      arrows: [...movement, ...included.flatMap((e) => e.arrows)],
    };
  }
  const king = after
    .board()
    .flat()
    .find((p) => p?.type === "k" && p.color === after.turn())!;
  const check = after.inCheck()
    ? after
        .attackers(king.square, m.color)
        .map((from) => route(from, king.square, "attack"))
    : [];

  if (m.isKingsideCastle() || m.isQueensideCastle())
    add(
      "El enroque aleja al rey del centro y lleva la torre a " +
        (m.isKingsideCastle() ? "f" : "d") +
        m.to[1] +
        ".",
      [
        route(
          ((m.isKingsideCastle() ? "h" : "a") + m.to[1]) as Square,
          ((m.isKingsideCastle() ? "f" : "d") + m.to[1]) as Square,
          kind,
        ),
      ],
    );
  if (m.captured) {
    const at = m.isEnPassant() ? m.to[0] + m.from[1] : m.to;
    add(
      "La captura" +
        (m.isEnPassant() ? " al paso" : "") +
        " elimina " +
        piece(m.captured).replace(/^el /, "al ") +
        " de " +
        at +
        ".",
    );
  }
  if (m.promotion)
    add(
      "El peón se convierte en " +
        names[m.promotion] +
        " y cambia las casillas que puede controlar.",
    );
  if (after.isCheckmate()) {
    add(
      "Es mate. El rey está en jaque y ninguna jugada legal puede salvarlo.",
      check,
    );
    return finish();
  }
  if (after.isStalemate()) {
    add(
      "Es ahogado. El rival no está en jaque y no tiene jugadas legales, así que son tablas.",
    );
    return finish();
  }
  if (before.inCheck())
    add(
      m.piece === "k"
        ? "El rey sale del jaque."
        : m.captured
          ? "Así se resuelve el jaque."
          : "La pieza se interpone y corta el jaque.",
    );
  if (after.inCheck())
    add("Es jaque. La próxima jugada tiene que proteger al rey.", check);
  if (effects.length >= 2 || m.isKingsideCastle() || m.isQueensideCastle())
    return finish();
  const seen = controls(after, m.to, m.color);
  const enemy = after.turn();
  const attacked = seen
    .filter((s) => after.get(s)?.color === enemy && after.get(s)?.type !== "k")
    .sort((a, b) => worth[after.get(b)!.type] - worth[after.get(a)!.type]);
  const central = seen.filter((s) => center.includes(s));
  const defenses = seen.filter(
    (s) => after.get(s)?.color === m.color && after.get(s)?.type !== "k",
  );
  const defended = defenses.find((s) => after.isAttacked(s, enemy));
  if (defended)
    add(
      "Refuerza la defensa de " + defended + ", que está bajo ataque.",
      coverage([defended]),
    );
  const uncovered = after
    .board()
    .flat()
    .find(
      (p) =>
        p &&
        p.color === enemy &&
        after
          .attackers(p.square, m.color)
          .some(
            (s) =>
              s !== m.to && !before.attackers(p.square, m.color).includes(s),
          ),
    );
  if (uncovered)
    add(
      "Al liberar " +
        m.from +
        ", otra pieza también puede atacar " +
        uncovered.square +
        ".",
      after
        .attackers(uncovered.square, m.color)
        .filter(
          (s) =>
            s !== m.to &&
            !before.attackers(uncovered.square, m.color).includes(s),
        )
        .map((s) => route(s, uncovered.square, "attack")),
    );
  const opens = before
    .attackers(m.from, m.color)
    .filter(
      (s) =>
        ["b", "q", "r"].includes(before.get(s)!.type) &&
        after.attackers(m.from, m.color).includes(s),
    );
  const escape =
    before.isAttacked(m.from, enemy) && !after.isAttacked(m.to, enemy);
  if (attacked.length)
    add(
      (attacked.length > 1 ? "Ataque doble. Desde " : "Desde ") +
        m.to +
        " ataca " +
        list(
          attacked
            .slice(0, 2)
            .map(
              (s) =>
                piece(after.get(s)!.type).replace(/^el /, "al ") + " de " + s,
            ),
        ) +
        ".",
      attacked.slice(0, 2).map((s) => route(m.to, s, "attack")),
      ({ to }, i) =>
        (i ? "También ataca " : "Ataque doble. Desde " + m.to + " ataca ") +
        piece(after.get(to)!.type).replace(/^el /, "al ") +
        " de " +
        to +
        ".",
    );
  if (escape && !before.inCheck())
    add(
      "Sale del ataque en " +
        m.from +
        " y llega a una casilla sin ataques rivales.",
    );
  if (center.includes(m.to))
    add(
      "Ocupa el centro" +
        (central.length ? " y controla " + list(central) : "") +
        ".",
      coverage(central),
      ({ to }, i) =>
        (i ? "También controla " : "Ocupa el centro y controla ") + to + ".",
    );
  if (opens.length && m.piece === "p")
    add(
      "Al liberar " +
        m.from +
        ", abre paso para " +
        list(opens.map((s) => piece(before.get(s)!.type) + " de " + s)) +
        ".",
      opens.map((s) => route(s, m.from, "cover")),
      ({ from }, i) =>
        (i
          ? "También abre paso para "
          : "Al liberar " + m.from + ", abre paso para ") +
        piece(before.get(from)!.type) +
        " de " +
        from +
        ".",
    );
  if (
    ["b", "n"].includes(m.piece) &&
    m.from[1] !== m.to[1] &&
    m.from[1] === (m.color === "w" ? "1" : "8")
  ) {
    add(
      "Sale de la primera línea" +
        (central.length
          ? " para disputar el centro desde " + m.to
          : " y deja libre " + m.from) +
        ".",
      coverage(central),
      ({ to }, i) =>
        (i
          ? "También controla "
          : "Sale de la primera línea y disputa el centro. Controla ") +
        to +
        ".",
    );
  } else if (!center.includes(m.to) && central.length)
    add(
      "Desde ahí controla " + list(central) + " y disputa el centro.",
      coverage(central),
      ({ to }, i) =>
        (i ? "También controla " : "Desde ahí disputa el centro. Controla ") +
        to +
        ".",
    );
  if (!defended && defenses.length)
    add(
      "Ahora defiende " + list(defenses.slice(0, 2)) + ".",
      coverage(defenses.slice(0, 2)),
      ({ to }, i) => (i ? "También defiende " : "Ahora defiende ") + to + ".",
    );
  if (!effects.length) {
    const gained = seen.filter(
      (s) => !before.attackers(s, m.color).includes(m.from),
    );
    if (gained.length)
      add(
        "Ahora controla " +
          list(gained.slice(0, 3)) +
          ". Conviene mirar qué piezas podrían entrar ahí.",
        coverage(gained.slice(0, 3)),
        ({ to }, i) =>
          (i ? "También controla " : "Ahora controla ") +
          to +
          "." +
          (i === Math.min(gained.length, 3) - 1
            ? " Conviene mirar qué piezas podrían entrar ahí."
            : ""),
      );
    else if (seen.length)
      add(
        "Desde " + m.to + " sigue cubriendo " + list(seen.slice(0, 3)) + ".",
        coverage(seen.slice(0, 3)),
        ({ to }, i) =>
          (i ? "También cubre " : "Desde " + m.to + " sigue cubriendo ") +
          to +
          ".",
      );
    else add("Deja libre " + m.from + " para que otra pieza pueda usarla.");
  }
  return finish(2);
}

export function explain(m: Move) {
  return annotate(m, m.color).text;
}
export function selection(g: Chess, from: Square) {
  const moves = g.moves({ square: from, verbose: true });
  const label = names[g.get(from)!.type] + " de " + from;
  if (!moves.length)
    return {
      text: "Tu " + label + " no tiene movimientos legales. Tocá otra pieza.",
      arrows: [] as Arrow[],
    };
  const captures = moves.filter((m) => m.captured);
  const preferred =
    captures[0] ?? moves.find((m) => center.includes(m.to)) ?? moves[0];
  const n = new Set(moves.map((m) => m.to)).size;
  const info = annotate(preferred, g.turn());
  const intro =
    "Tu " +
    label +
    " tiene " +
    n +
    (n === 1 ? " destino legal." : " destinos legales.") +
    " Si vas a " +
    preferred.to +
    ", fijate qué cambia.";
  return {
    arrows: info.arrows,
    text: intro + " " + info.text,
    phrases: [{ text: intro, arrow: info.arrows[0] }, ...info.phrases.slice(1)],
  };
}
export function describe(m: Move, color: Color) {
  return {
    label:
      (m.color === color ? "Vos" : "Rival") +
      " · " +
      names[m.piece] +
      " " +
      m.from +
      " → " +
      m.to,
    ...annotate(m, color),
  };
}
export function caution(m: Move, base: Analysis, next: Analysis, mode: Mode) {
  const loss = (base.score - next.score) * (m.color === "w" ? 1 : -1);
  if (
    m.lan === base.best ||
    mode === "Jugar" ||
    base.fen !== m.before ||
    next.fen !== m.after ||
    loss < (mode === "Practicar" ? 2 : 1)
  )
    return "";
  const g = new Chess(m.after);
  const reply = g.moves({ verbose: true }).find((r) => r.lan === next.best);
  if (!reply) return "";
  if (reply.san.includes("#"))
    return "El rival podría dar mate en una jugada. ¿Qué casilla de tu rey queda sin cubrir?";
  const risk = risks(g, m.color).find((p) => p.capture?.lan === reply.lan);
  if (risk)
    return (
      "Tu " +
      names[risk.type] +
      " de " +
      risk.square +
      " quedaría sin defensa. El rival podría capturar desde " +
      reply.from +
      ". ¿Podés evitar esa captura?"
    );
  const intro =
    loss > 50
      ? "El análisis detecta un cambio decisivo."
      : "Según el motor, tu posición podría empeorar unos " +
        loss.toFixed(1).replace(".", ",") +
        " puntos. Un peón vale un punto.";
  return (
    intro +
    " Una respuesta posible es " +
    san(reply.san) +
    ". " +
    explain(reply)
  );
}
