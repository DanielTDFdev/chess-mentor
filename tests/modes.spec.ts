import { test, expect, type Page } from "@playwright/test";
async function position(page: Page, mode: string, moves: string[]) {
  await page.addInitScript(
    ({ mode, moves }) =>
      localStorage.setItem(
        "mentor:1:game",
        JSON.stringify({ color: "w", level: 0, date: 1, mode, moves }),
      ),
    { mode, moves },
  );
  await page.goto("./");
}
async function move(page: Page, from: string, to: string) {
  for (const s of [from, to])
    await page.locator("[data-square=" + s + "]").click();
}
test("Aprender explica la selección, ambas jugadas y el historial", async ({
  page,
}) => {
  await page.goto("./");
  await expect(page.getByRole("button", { name: "Aprender" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator("[data-square=e2]").click();
  await expect(page.locator(".visual-guide")).toContainText(
    "mover tu peón acá",
  );
  await page.locator("[data-square=e4]").click();
  await expect(page.locator(".visual-guide")).toContainText("Moviste el peón", {
    timeout: 15000,
  });
  await expect(page.locator(".arrow .guide-own")).toBeVisible();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.locator(".visual-guide")).toContainText(
    "Jugada del rival",
    {
      timeout: 15000,
    },
  );
  await page.getByLabel("Anterior", { exact: true }).click();
  await expect(page.locator(".visual-guide")).toContainText("Moviste el peón");
  await expect(page.locator(".opponent")).toHaveCount(0);
  await page.getByText("Volver a la partida").click();
  await page.getByRole("button", { name: "Practicar" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Practicar" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".comments,.help,.evaluation")).toHaveCount(0);
  await expect(page.locator(".row button")).toHaveCount(2);
});
for (const mode of ["Aprender", "Practicar"]) {
  test(
    mode + " avisa antes de permitir mate y respeta la decisión",
    async ({ page }) => {
      await position(page, mode, ["f2f3", "e7e5"]);
      await move(page, "g2", "g4");
      await expect(
        mode === "Aprender"
          ? page.locator(".inline-warning")
          : page.getByRole("dialog"),
      ).toContainText("mate", {
        timeout: 15000,
      });
      await expect(page.locator(".frame .arrow .guide-attack")).toHaveCount(
        mode === "Aprender" ? 1 : 0,
      );
      await page.getByText("Pensarlo de nuevo").click();
      await expect(page.locator(".row button")).toHaveCount(2);
      await move(page, "g2", "g4");
      await page.getByText("Jugar igual").click();
      await expect(page.locator(".row button").nth(2)).toHaveText("g4");
    },
  );
}
test("Jugar oculta ayuda hasta el final y habilita revisión", async ({
  page,
}) => {
  await position(page, "Jugar", [
    "e2e4",
    "e7e5",
    "f1c4",
    "b8c6",
    "d1h5",
    "g8f6",
  ]);
  await expect(page.locator(".comments,.help,.evaluation")).toHaveCount(0);
  await move(page, "h5", "f7");
  await expect(page.locator(".own")).toContainText("mate");
  await page.getByText("Revisar desde la primera jugada").click();
  await expect(page.locator(".own")).toContainText("e2 → e4");
  await page.getByLabel("Siguiente").click();
  await expect(page.locator(".opponent")).toContainText("e7 → e5");
});
