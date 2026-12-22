import { test, expect } from "@playwright/test";
test("Daniela reproduce una grabación y permite recuperar la voz anterior", async ({
  page,
}) => {
  test.setTimeout(60000);
  let pack = false;
  page.on("request", (req) => {
    if (req.url().endsWith("daniela-v2.bin")) pack = true;
  });
  await page.addInitScript(() => {
    localStorage.setItem("mentor:1:alex", "yes");
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = function (...args) {
      document.body.dataset.decoded = "yes";
      return decode.apply(this, args);
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (
        document.body.dataset.decoded &&
        this.buffer &&
        this.buffer.duration > 0.3 &&
        this.buffer.getChannelData(0).some((s) => s > 0.025)
      )
        document.body.dataset.clip = "yes";
      return start.apply(this, args);
    };
  });
  await page.goto("./");
  await page.getByLabel("Configuración").click();
  await expect(page.getByLabel("Muestra de Daniela")).toBeVisible();
  expect(pack).toBe(false);
  await page.getByText("Usar a Daniela gratis").click();
  await expect(page.locator(".daniela small")).toContainText(
    "Daniela está activa",
    { timeout: 18000 },
  );
  await page.getByLabel("Cerrar").click();
  await page.reload();
  await page.locator(".show-me").click();
  await expect(page.locator("body")).toHaveAttribute("data-clip", "yes", {
    timeout: 15000,
  });
  await page.locator(".show-me").click();
  await page.getByLabel("Configuración").click();
  await page.locator(".daniela button").click();
  await expect(page.locator(".alex small")).toContainText("Alex está activo");
});
test("Daniela viene activa y recuerda si se elige la voz del dispositivo", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByLabel("Configuración").click();
  await expect(page.locator(".daniela small")).toContainText(
    "Daniela está activa",
  );
  await page.getByText("Usar la voz del dispositivo").click();
  await page.reload();
  await page.getByLabel("Configuración").click();
  await expect(page.getByText("Usar a Daniela gratis")).toBeVisible();
});
