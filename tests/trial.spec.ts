import { test, expect, type Page } from "@playwright/test";
async function openTrial(page: Page, moves: string[] = []) {
  await page.addInitScript(
    (moves) =>
      localStorage.setItem(
        "mentor:1:game",
        JSON.stringify({
          mode: "Aprender",
          moves,
          color: "w",
          level: 0,
          date: 1,
        }),
      ),
    moves,
  );
  await page.goto("./");
  await page.getByRole("button", { name: "Probar jugadas" }).click();
  const d = page.getByRole("dialog");
  await expect(d).toBeVisible();
  return {
    d,
    move: async (from: string, to: string) => {
      for (const s of [from, to])
        await d.locator("[data-square=" + s + "]").click();
    },
  };
}
test("comparar dos jugadas desde la misma posición sin guardar las pruebas", async ({
  page,
}) => {
  const { d, move } = await openTrial(page);
  await move("e2", "e4");
  await expect(d.locator("p")).toContainText("abre paso");
  await expect(d.locator("p")).not.toContainText(/[a-h][1-8]/);
  await d.getByText("Ver respuesta del rival").click();
  await expect(d.locator(".guide-rival")).toBeVisible();
  await d.getByText("Probar otra").click();
  await expect(d.locator("[data-square=e2] .piece")).toBeVisible();
  await move("g1", "f3");
  await d.getByText("Ver respuesta del rival").click();
  await expect(d.locator("[data-square=f3] .piece")).toBeVisible();
  await d.getByText("Opción A").click();
  await expect(d.locator("[data-square=e4] .piece")).toBeVisible();
  await expect(d.locator("[data-square=g1] .piece")).toBeVisible();
  await d.getByText("Cambiar jugada").click();
  await move("d2", "d4");
  await d.getByText("Volver sin jugar").click();
  await expect(page.locator(".row button")).toHaveCount(0);
  await expect(page.locator("[data-square=d2] .piece")).toBeVisible();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("mentor:1:game")!).moves,
    ),
  ).toEqual([]);
});
test("probar un mate y jugar solo al confirmar", async ({ page }) => {
  const { d, move } = await openTrial(page, [
    "e2e4",
    "e7e5",
    "f1c4",
    "b8c6",
    "d1h5",
    "g8f6",
  ]);
  await move("h5", "f7");
  await expect(d.locator("p")).toContainText("mate");
  await expect(d.getByText("Ver respuesta del rival")).toHaveCount(0);
  await d.getByText("Jugar esta en la partida").click();
  await expect(page.locator(".row button")).toHaveCount(7);
  await expect(page.locator(".own")).toContainText("mate");
});
test("la sugerencia se puede probar y elegir sin adelantar al rival", async ({
  page,
}) => {
  const { d } = await openTrial(page);
  await d.getByText("Probar sugerencia").click();
  await d.getByText("Ver respuesta del rival").click();
  await d.getByText("Jugar esta en la partida").click();
  await expect(page.getByText("Continuar", { exact: true })).toBeVisible({
    timeout: 15000,
  });
  await expect(page.locator(".row button")).toHaveCount(1);
});
test("una alternativa permite mate y la otra mantiene al rey a salvo del mate inmediato", async ({
  page,
}) => {
  const { d, move } = await openTrial(page, ["f2f3", "e7e5"]);
  await move("g2", "g4");
  await d.getByText("Ver respuesta del rival").click();
  await expect(d.locator("p")).toContainText("jaque mate");
  await expect(d.locator("[data-square=h4] .piece")).toBeVisible();
  await d.getByText("Probar otra").click();
  await move("e2", "e4");
  await d.getByText("Ver respuesta del rival").click();
  await expect(d.locator("p")).not.toContainText("jaque mate");
  await d.getByText("Opción A").click();
  await expect(d.locator("p")).toContainText("jaque mate");
  await d.getByText("Volver sin jugar").click();
  await expect(page.locator(".row button")).toHaveCount(2);
});
