import test from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { replay, lessons, hint, risks, result } from "../src/chess.ts";
test("rechaza movimientos ilegales y jaque propio", () => {
  assert.throws(() => replay(["e2e5"]));
  assert.throws(() => replay(["e2f2"], "4r1k1/8/8/8/8/8/4R3/4K3 w - - 0 1"));
});
test("enroque y captura al paso", () => {
  const g = replay(["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "O-O"]);
  assert.equal(g.get("f1")?.type, "r");
  const ep = replay(["e4", "a5", "e5", "d5", "exd6"]);
  assert.equal(ep.get("d5"), undefined);
  assert.equal(ep.get("d6")?.color, "w");
});
test("cuatro promociones", () => {
  for (const p of "qrbn")
    assert.equal(
      replay(["a7a8" + p], "7k/P7/8/8/8/8/8/7K w - - 0 1").get("a8")?.type,
      p,
    );
});
test("mate, ahogado y triple repetición", () => {
  assert.match(result(replay(["f3", "e5", "g4", "Qh4#"])), /mate/);
  assert.match(result(new Chess("7k/5K2/6Q1/8/8/8/8/8 b - - 0 1")), /ahogado/);
  assert.match(
    result(replay(["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"])),
    /repetición/,
  );
});
test("solo indica captura si es legal, incluso con una clavada", () => {
  const g = new Chess("4k3/4r3/8/8/8/8/K7/4R3 b - - 0 1");
  g.put({ type: "n", color: "w" }, "a7");
  const danger = risks(g, "w").find((p) => p.square === "a7");
  assert.equal(danger?.attack, "e7");
  assert.equal(danger?.capture, undefined);
  assert.equal(
    risks(replay(["e4", "d5", "a3"]), "w").find((r) => r.square === "e4")
      ?.capture?.from,
    "d5",
  );
});
test("cada lección tiene una solución legal y cumple su objetivo", () => {
  const games = lessons.map((l) => {
    const g = new Chess(l.fen);
    assert.ok(!g.isGameOver() && !g.inCheck());
    g.move(l.answer);
    return g;
  });
  assert.ok(games[0].attackers("g3", "w").includes("f2"));
  assert.ok(!games[0].isAttacked("g3", "b"));
  assert.ok(games[1].attackers("d5", "w").includes("e4"));
  assert.ok(games[2].inCheck() && games[2].attackers("h8", "w").includes("f7"));
  assert.ok(games[3].isCheckmate());
});
test("las pistas progresan sin alterar el tablero", () => {
  const g = new Chess(),
    a = { fen: g.fen(), best: "e2e4", score: 0.2, line: [] };
  assert.match(hint(g, a, 1).text, /¿/);
  assert.equal(hint(g, a, 2).mark, "e2");
  assert.equal(hint(g, a, 3).arrow, undefined);
  assert.deepEqual(hint(g, a, 4).arrow, ["e2", "e4"]);
  assert.equal(g.fen(), a.fen);
});
