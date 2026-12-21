import { test } from "node:test";
import assert from "node:assert/strict";
import { replay } from "../src/chess.ts";
import { caution, describe, explain, modeOf } from "../src/mentor.ts";

const moves = (line: string[]) => replay(line).history({ verbose: true });
test("Aprender es el modo inicial, incluso con datos anteriores", () => {
  assert.equal(modeOf({}), "Aprender");
  const [first, second] = moves(["e4", "e5"]);
  assert.match(describe(first, "w").text, /d5.*dama.*alfil/);
  assert.match(describe(second, "w").label, /Rival/);
  assert.match(describe(second, "b").label, /Vos/);
  assert.match(describe(second, "b").text, /d4/);
});
test("la explicación distingue enroque, jaque mate, promoción y captura al paso", () => {
  assert.match(
    explain(moves(["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "O-O"]).at(-1)!),
    /torre a f1/,
  );
  assert.match(explain(moves(["f3", "e5", "g4", "Qh4#"]).at(-1)!), /mate/);
  assert.match(
    explain(moves(["e4", "a6", "e5", "d5", "exd6"]).at(-1)!),
    /al paso.*d5/,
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
