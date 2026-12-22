import { test, expect } from "@playwright/test";
test("la muestra no carga el modelo y la activación es reversible", async ({
  page,
}) => {
  let loads = 0;
  page.on("request", (req) => {
    if (req.url().includes("/alex-v1/")) loads++;
  });
  await page.goto("./");
  await page.getByLabel("Configuración").click();
  await expect(page.locator(".alex audio")).toHaveAttribute(
    "src",
    "./engine/alex.wav",
  );
  expect(loads).toBe(0);
  await page.route("**/alex-worker.js", (route) => route.abort());
  await page.getByText(/Usar a Alex/).click();
  await expect(page.locator(".alex small")).toContainText("No se pudo");
  expect(
    await page.evaluate(() => localStorage.getItem("mentor:1:alex")),
  ).toBeNull();
});
test("Alex genera audio en el dispositivo y se puede desactivar", async ({
  page,
}) => {
  test.setTimeout(100000);
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const b = this.buffer;
      if (
        b &&
        b.sampleRate === 24000 &&
        b.duration > 0.3 &&
        b.getChannelData(0).some((x) => x > 0.03)
      )
        document.body.dataset.alex = "yes";
      return start.apply(this, args);
    };
  });
  await page.goto("./");
  await page.getByLabel("Configuración").click();
  await page.getByText(/Usar a Alex/).click();
  await expect(page.locator(".alex small")).toContainText("Alex está activo", {
    timeout: 40000,
  });
  await page.getByLabel("Cerrar").click();
  await page.locator(".show-me").click();
  await expect(page.locator("body")).toHaveAttribute("data-alex", "yes", {
    timeout: 38000,
  });
  await page.locator(".show-me").click();
  await page.getByLabel("Configuración").click();
  await page.getByText("Volver a la voz anterior").click();
  expect(await page.evaluate(() => localStorage.getItem("mentor:1:alex"))).toBe(
    "no",
  );
});
