import { test, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";
for (const width of [390, 820, 1366])
  test("account and ledger " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.goto("/");
    const checkWidth = async () =>
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    await checkWidth();
    await page.getByText("Create your account").click();
    await page.getByLabel("Name").fill("Test");
    const email = "test" + width + "@example.org",
      password = randomBytes(12).toString("hex");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Recorded balance")).toBeVisible();
    await page.getByLabel("Add transaction").click();
    await page.getByLabel("Amount (₹)").fill("56.12");
    await page.getByLabel("Merchant").fill("Swiggy");
    await page.getByLabel("Description").focus();
    await page.getByText("Use Food").click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Swiggy")).toBeVisible();
    await checkWidth();
    await page.reload();
    await expect(page.getByText("Swiggy")).toBeVisible();
    if (width < 900) await page.getByLabel("Menu", { exact: true }).click();
    await page.getByRole("link", { name: "Transactions" }).click();
    await expect(page.getByText("Swiggy")).toBeVisible();
    await checkWidth();
    await page.getByText("Edit", { exact: true }).click();
    await page.getByLabel("Amount (₹)").fill("26.49");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText(/26\.49/)).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await page.getByText("Delete", { exact: true }).click();
    await expect(page.getByText(/No matches/)).toBeVisible();
    if (width < 900) await page.getByLabel("Menu", { exact: true }).click();
    await page.getByText("Sign out").click();
    await expect(page.getByText("Welcome back")).toBeVisible();
  });
