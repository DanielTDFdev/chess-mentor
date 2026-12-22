import { test } from "node:test";
import assert from "node:assert/strict";
import { replay } from "../src/chess.ts";
import { caution, describe, explain, modeOf } from "../src/mentor.ts";

const moves = (line: string[]) => replay(line).history({ verbose: true });
test("Aprender es el modo inicial, incluso con datos anteriores", () => {
  assert.equal(modeOf({}), "Aprender");
  const [first, second] = moves(["e4", "e5"]);
  assert.match(describe(first, "w").text, /centro.*dama.*alfil/);
  assert.match(describe(second, "w").label, /Rival/);
  assert.match(describe(second, "b").label, /Vos/);
  assert.match(describe(second, "b").text, /centro/);
});
test("la explicación distingue enroque, jaque mate, promoción y captura al paso", () => {
  assert.match(
    explain(moves(["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "O-O"]).at(-1)!),
    /torre se mueve hacia el centro/,
  );
  assert.match(explain(moves(["f3", "e5", "g4", "Qh4#"]).at(-1)!), /mate/);
  assert.match(
    explain(moves(["e4", "a6", "e5", "d5", "exd6"]).at(-1)!),
    /al paso/,
  );
  assert.match(
    explain(
      replay(["a7a8n"], "7k/P7/8/8/8/8/8/7K w - - 0 1").history({
        verbose: true,
      })[0],
    ),
    /caballo/,
  );
});
test("umbrales de aviso y perspectiva de negras", () => {
  const m = moves(["e4", "d5"]).at(-1)!;
  const a = { fen: m.before, score: 0, best: "e7e5", line: [] };
  const b = { fen: m.after, score: 1.5, best: "e4d5", line: [] };
  assert.ok(caution(m, a, b, "Aprender"));
  assert.equal(caution(m, a, b, "Practicar"), "");
  b.score = 3;
  assert.ok(caution(m, a, b, "Practicar"));
  assert.equal(caution(m, a, b, "Jugar"), "");
  assert.equal(caution(m, a, { ...b, score: -3 }, "Aprender"), "");
});
test("Aprender explica ambos lados sin códigos de casillas ni notación", () => {
  for (const line of [
    ["e4", "d5", "exd5", "Qxd5", "Nc3"],
    ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "O-O"],
    ["f3", "e5", "g4", "Qh4#"],
  ]) {
    for (const m of moves(line)) {
      for (const c of ["w", "b"] as const) {
        const info = describe(m, c);
        assert.doesNotMatch(
          [info.label, info.text, ...info.phrases.map((p) => p.text)].join(" "),
          /[a-h][1-8]|[+#]/,
        );
        assert.ok(info.phrases.every((p) => p.arrow));
      }
    }
  }
});
test("Daniela reconoce el mate solo para quien lo da y señala el blanco del caballo", () => {
  const mate = moves(["f3", "e5", "g4", "Qh4#"]).at(-1)!;
  assert.match(describe(mate, "b").text, /¡Buena esa!/);
  assert.doesNotMatch(describe(mate, "w").text, /¡Buena esa!/);
  const knight = moves(["e4", "Nf6"]).at(-1)!;
  const warning = describe(knight, "w").phrases.find((p) =>
    p.text.includes("Ojo con ese caballo"),
  );
  assert.match(warning!.text, /ataca tu peón/);
  assert.equal(warning!.arrow?.from, "f6");
  assert.equal(warning!.arrow?.to, "e4");
  assert.doesNotMatch(describe(knight, "b").text, /Ojo con ese caballo/);
  const safe = moves(["e4", "Nc6"]).at(-1)!;
  assert.doesNotMatch(describe(safe, "w").text, /Ojo con ese caballo/);
});
