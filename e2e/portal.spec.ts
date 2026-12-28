import { expect, test } from '@playwright/test';

test.describe('Standalone Math-to-ML Student Portal', () => {
  test('loads /map with 28 Sem 1–7 concepts, Curriculum title, dark mode toggle, and Cmd+K palette', async ({ page }) => {
    await page.goto('/map');
    await expect(page.getByRole('heading', { name: /Sem 1–7 Math → ML Curriculum/i })).toBeVisible();
    await expect(page.getByText(/28 connected concepts/i)).toBeVisible();

    // Verify Graph and Flowchart view toggles
    await page.getByRole('button', { name: /Dependency Graph/i }).click();
    await expect(page.getByRole('button', { name: /Flowchart/i })).toBeVisible();
    await page.getByRole('button', { name: /Flowchart/i }).click();
    await expect(page.locator('.react-flow')).toBeVisible();

    // Open Cmd/Ctrl+K palette via Navbar trigger and search outside-syllabus topic
    await page.getByRole('button', { name: /Open command palette/i }).click();
    const input = page.getByPlaceholder(/Jump to any Sem 1–7 concept/i);
    await expect(input).toBeVisible();
    await input.fill('Fourier Transform');
    await expect(page.getByText(/Generate Math → ML Bridge Card/i)).toBeVisible();
    await page.keyboard.press('Escape');

    // Toggle theme cleanly
    await page.getByRole('button', { name: /Switch to (light|dark) theme/i }).click();
  });

  test('runs inline 5-level Pre-Lab Check on Shapley concept before opening tailored Lab and AI Tutor', async ({ page }) => {
    await page.goto('/concept/shapley-xai');
    await expect(page.getByRole('heading', { name: /Shapley Values & Integrated Gradients/i })).toBeVisible();

    // Complete all 5 inline diagnostic levels (no skip bypass)
    const diagnostic = page.getByRole('region', { name: /Pre-lab diagnostic/i });
    await expect(diagnostic).toBeVisible();
    for (let step = 0; step < 5; step++) {
      await diagnostic.getByRole('button', { name: /^A\s/i }).click();
      await diagnostic.getByRole('button', { name: /Next|See Lab Plan/i }).click();
    }
    await page.getByRole('button', { name: /Start Lab/i }).click();

    // Tailored Lab is now visible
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

  test('shows sidebar deep links to Weak Roots and Library & Notes in /my-semester', async ({ page }) => {
    await page.goto('/my-semester?tab=gaps');
    await expect(page.getByRole('heading', { name: /Progress/i })).toBeVisible();
    await expect(page.getByText(/Flagged math roots/i)).toBeVisible();

    await page.goto('/my-semester?tab=library');
    await expect(page.getByText(/Saved Bridge Cards/i)).toBeVisible();
  });
});
