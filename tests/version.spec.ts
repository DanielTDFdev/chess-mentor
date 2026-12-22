import { test, expect } from "@playwright/test";
import { version } from "../package.json";
test("la versión cargada se ve junto al logo y en Configuración", async ({
  page,
}) => {
  await page.goto("./");
  const label = page.locator(".wordmark .version");
  await expect(label).toHaveText("v" + version);
  await expect(label).toBeInViewport({ ratio: 0.99 });
  await page.getByLabel("Configuración").click();
  await expect(page.locator("dialog")).toContainText("v" + version);
  await expect(page.getByText("Voz del profe · Alex")).toBeVisible();
});
