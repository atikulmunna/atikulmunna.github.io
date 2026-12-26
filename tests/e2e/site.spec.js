const { test, expect } = require('@playwright/test');

test.describe('Cross-browser portfolio smoke', () => {
  test('the home page loads every section', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toContainText('Models that see');
    for (const id of ['top', 'experience', 'stack', 'projects', 'opensource', 'research', 'contact']) {
      await expect(page.locator(`#${id}`)).toBeAttached();
    }
    await expect(page.locator('.notch')).toBeVisible();
  });

  test('the headline keeps its two sentences on two lines, from small phones to wide screens', async ({ page }) => {
    for (const width of [320, 390, 1288, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      const lines = await page.evaluate(async () => {
        await document.fonts.ready;
        // Stop the blinking eyes first: mid-squash, the "ee" box reports a moved position.
        document.getAnimations().forEach((animation) => animation.cancel());
        const h1 = document.querySelector('h1');
        const walk = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
        const byTop = new Map();
        while (walk.nextNode()) {
          const node = walk.currentNode;
          if (node.parentElement.closest('svg') || !node.data.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          const top = Math.round(range.getClientRects()[0].top);
          byTop.set(top, (byTop.get(top) || '') + node.data);
        }
        return [...byTop.keys()].sort((a, b) => a - b).map((top) => byTop.get(top).replace(/\s+/g, ' ').trim());
      });
      expect(lines, `at ${width}px`).toEqual(['Models that see.', 'Agents that behave.']);
    }
  });

  test('the notch opens and its links take you to a section', async ({ page }) => {
    await page.goto('/');
    const notch = page.locator('.notch');
    await page.locator('.notch-face').click();
    await expect(notch).toHaveAttribute('data-view', 'list');
    await page.locator('.notch-links a[href="#research"]').click();
    await expect(notch).toHaveAttribute('data-view', 'closed');
    await expect(page.locator('#research')).toBeInViewport();
  });

  test('the project tabs switch areas', async ({ page }) => {
    await page.goto('/');
    await page.locator('#tab-research').click();
    await expect(page.locator('#panel-research')).toBeVisible();
    await expect(page.locator('#panel-llm-agents')).toBeHidden();
  });

  test('Details opens the project README page', async ({ page }) => {
    await page.goto('/');
    await page.locator('a[href="project.html?repo=localvision"]').first().click();
    await expect(page).toHaveURL(/project\.html\?repo=localvision/);
    await expect(page.locator('[data-title]')).toHaveText('localVision');
    await expect(page.locator('.md > section').first()).toBeAttached();
    await expect(page.locator('.toc a').first()).toBeVisible();
  });

  test('a publication page loads with its sections', async ({ page }) => {
    await page.goto('/publications/flightmight.html');
    await expect(page.locator('h1')).toContainText('flightMight');
    await expect(page.locator('.toc a')).toHaveCount(4);
  });

  test('on a phone, the notch is a menu button that opens the section list', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.locator('.face-label')).toBeHidden();
    await page.locator('.notch-face').click();
    await expect(page.locator('.notch-links a[href="#projects"]')).toBeVisible();
    await expect(page.locator('.notch-links a[href="#contact"]')).toBeVisible();
  });
});
