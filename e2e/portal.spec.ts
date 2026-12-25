import { expect, test } from '@playwright/test';

test.describe('Standalone Math-to-ML Student Portal', () => {
  test('loads /map with 28 Sem 1–7 concepts, dark mode toggle, and Cmd+K palette', async ({ page }) => {
    await page.goto('/map');
    await expect(page.getByRole('heading', { name: /Sem 1–7 Math → ML Learning Map/i })).toBeVisible();
    await expect(page.getByText(/28 connected concepts/i)).toBeVisible();

    // Open Cmd/Ctrl+K palette via Navbar trigger and search outside-syllabus topic
    await page.getByRole('button', { name: /Open command palette/i }).click();
    const input = page.getByPlaceholder(/Jump to any Sem 1–7 concept/i);
    await expect(input).toBeVisible();
    await input.fill('Fourier Transform');
    await expect(page.getByText(/Generate Math → ML Bridge Card/i)).toBeVisible();
    await page.keyboard.press('Escape');

    // Toggle theme cleanly
    await page.getByRole('button', { name: /Switch theme/i }).click();
  });

  test('navigates to Sem 7 Shapley concept workspace, expands all simulation parameters, and opens AI Tutor Drawer', async ({ page }) => {
    await page.goto('/concept/shapley-xai');
    await expect(page.getByRole('heading', { name: /Shapley Values & Integrated Gradients/i })).toBeVisible();
    await expect(page.getByText(/Where ML Uses It/i)).toBeVisible();
    await expect(page.getByText(/Why It Matters/i)).toBeVisible();

    // Expand All Parameters
    await page.getByRole('button', { name: /All Parameters/i }).click();
    await expect(page.getByText(/Synergy Weight/i)).toBeVisible();

    // Switch to Behind the Code tab
    await page.getByRole('tab', { name: /Behind the Code/i }).click();
    await expect(page.getByText(/Behind the ML Library Call/i)).toBeVisible();

    // Open Agentic AI Tutor Drawer and inspect Tutor Memory
    await page.getByRole('button', { name: /Open AI Tutor/i }).click();
    await expect(page.getByText(/AI Study Tutor/i)).toBeVisible();
    await page.getByRole('button', { name: /Memory/i }).click();
    await expect(page.getByText(/What the Tutor Remembers/i)).toBeVisible();
  });

  test('shows non-empty Stage 4 (Sem 7) progress in /my-semester', async ({ page }) => {
    await page.goto('/my-semester');
    await expect(page.getByRole('heading', { name: /Progress/i })).toBeVisible();
    await expect(page.getByText(/Concept Mastery Breakdown/i)).toBeVisible();
  });
});
