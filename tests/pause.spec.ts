import { test, expect, type Page } from "@playwright/test";

const next = (page: Page) =>
  page.getByRole("button", { name: "Continuar", exact: true });
async function openPawn(page: Page) {
  await page.locator("[data-square=e2]").click();
  await page.locator("[data-square=e4]").click();
}
test("Aprender espera con la explicación y las flechas aun al recargar", async ({
  page,
}) => {
  await page.goto("./");
  await expect(page.locator(".wordmark")).toContainText("Chaskiboom");
  await expect(page.locator(".wordmark small")).toContainText("Chess Tutor");
  await expect(next(page)).toHaveCount(0);
  await openPawn(page);
  await expect(next(page)).toBeVisible({ timeout: 15000 });
  await page.reload();
  await expect(page.locator(".visual-guide")).toContainText("Moviste el peón");
  await expect(page.locator("[data-from=e2][data-to=e4]")).toBeVisible();
  await page.locator("[data-square=e4]").click();
  await expect(page.locator(".visual-guide")).toContainText("Desde el centro");
  await expect(page.locator(".guide[data-to=d5]")).toBeVisible();
  await expect(page.locator("[data-square=d5]")).toHaveAttribute(
    "data-focus",
    "cover",
  );
  await expect(page.locator(".row button")).toHaveCount(1);
  await page.getByLabel("Anterior", { exact: true }).click();
  await expect(next(page)).toHaveCount(0);
  await page.getByText("Volver a la partida").click();
  await expect(next(page)).toBeVisible();
  await expect(page.locator(".row button")).toHaveCount(1);
  await next(page).click();
  await expect(next(page)).toHaveCount(0);
  await expect(page.locator(".row button")).toHaveCount(2, { timeout: 15000 });
  await page.getByText("Deshacer").click();
  await openPawn(page);
  await expect(next(page)).toBeVisible();
  await page.getByText("Deshacer").click();
  await expect(page.locator(".row button")).toHaveCount(0);
});
for (const mode of ["Practicar", "Jugar"]) {
  test(
    mode + " responde automáticamente al salir de la pausa",
    async ({ page }) => {
      await page.goto("./");
      await openPawn(page);
      await expect(next(page)).toBeVisible({ timeout: 15000 });
      await page.getByRole("button", { name: mode, exact: true }).click();
      await expect(next(page)).toHaveCount(0);
      await expect(page.locator(".row button")).toHaveCount(2, {
        timeout: 15000,
      });
    },
  );
}
test("una jugada que termina la partida no deja al rival en pausa", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "mentor:1:game",
      JSON.stringify({
        color: "b",
        mode: "Aprender",
        level: 0,
        date: 1,
        moves: ["f2f3", "e7e5", "g2g4"],
      }),
    ),
  );
  await page.goto("./");
  await page.locator("[data-square=d8]").click();
  await page.locator("[data-square=h4]").click();
  await expect(page.locator(".intro")).toContainText("Jaque mate");
  await expect(next(page)).toHaveCount(0);
});
