import { test, expect, type Page } from "@playwright/test";

async function loadGame(page: Page, moves: string[], voice = true) {
  await page.addInitScript(
    ({ moves, voice }) => {
      localStorage.setItem(
        "mentor:1:game",
        JSON.stringify({
          moves,
          mode: "Aprender",
          level: 0,
          color: "w",
          date: 1,
        }),
      );
      localStorage.setItem("mentor:1:guides", "false");
      const queue: string[] = [];
      let current: SpeechSynthesisUtterance | undefined;
      Object.defineProperty(window, "speechSynthesis", {
        value: voice
          ? {
              speak(u: SpeechSynthesisUtterance) {
                current = u;
                queue.push(u.text);
                document.body.dataset.voice = JSON.stringify(queue);
                u.onstart?.call(u, {} as SpeechSynthesisEvent);
              },
              cancel() {
                current = undefined;
              },
            }
          : undefined,
      });
      Object.defineProperty(window, "SpeechSynthesisUtterance", {
        value: class {
          constructor(public text: string) {}
        },
      });
      window.addEventListener("finish-speech", () =>
        current?.onend?.call(current, {} as SpeechSynthesisEvent),
      );
    },
    { moves, voice },
  );
  await page.goto("./");
}
const words = (p: Page) =>
  p.evaluate(() => JSON.parse(document.body.dataset.voice ?? "[]") as string[]);

test("repetir en pausa reinicia la voz y las flechas sin habilitar el audio automático", async ({
  page,
}) => {
  await loadGame(page, ["e2e4"]);
  const repeat = page.locator(".own .repeat-voice");
  await expect(page.locator(".arrow")).toHaveCount(0);
  await repeat.click();
  const marker = page.locator(".arrow [data-from=e2][data-to=e4]");
  await expect(marker).toBeVisible();
  const previous = await marker.elementHandle();
  await repeat.click();
  await expect.poll(() => words(page)).toHaveLength(2);
  expect((await words(page))[1]).toMatch(/Moviste de e2 a e4.*controla d5/);
  expect(await previous!.evaluate((el) => el.isConnected)).toBe(false);
  await expect(page.locator(".listen")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(page.locator(".row button")).toHaveCount(1);
  await page.getByText("Continuar", { exact: true }).click();
  await expect(page.locator(".opponent")).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".arrow")).toHaveCount(0);
  expect(await words(page)).toHaveLength(2);
});
test("cada comentario repite solo la explicación elegida con su posición", async ({
  page,
}) => {
  await loadGame(page, ["e2e4", "d7d5"]);
  await page.locator(".opponent .repeat-voice").click();
  await expect(page.locator(".arrow [data-from=d5][data-to=e4]")).toBeVisible();
  await expect.poll(() => words(page)).toHaveLength(1);
  expect((await words(page))[0]).toMatch(/El rival movió de d7 a d5/);
  await page.locator(".own .repeat-voice").click();
  await expect(page.locator(".arrow [data-from=e4][data-to=d5]")).toBeVisible();
  await expect(page.locator("[data-square=d7] .piece")).toHaveCount(1);
  await page.evaluate(() => window.dispatchEvent(new Event("finish-speech")));
  await expect.poll(() => words(page)).toHaveLength(2);
  expect((await words(page))[1]).toMatch(/Moviste de e2 a e4/);
  await page.getByText("Volver a la partida").click();
  await expect(page.locator(".row button")).toHaveCount(2);
  await expect(page.locator(".arrow")).toHaveCount(0);
  await page.getByRole("button", { name: "Practicar", exact: true }).click();
  await expect(page.locator(".repeat-voice")).toHaveCount(0);
});
test("sin voz disponible se conservan texto y flechas", async ({ page }) => {
  await loadGame(page, ["e2e4"], false);
  await page.locator(".repeat-voice").click();
  await expect(page.getByText("Voz no disponible")).toBeVisible();
  await expect(page.locator(".own")).toContainText("controla d5");
  await expect(page.locator(".arrow .guide-own")).toBeVisible();
});
