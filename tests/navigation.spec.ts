import { expect, test } from './fixtures';

/**
 * Reproduction for: https://github.com/mswjs/playwright/issues/35
 *
 * "Error: route.continue: Route is already handled!"
 *
 * The issue is a race condition between @msw/playwright's async route handlers
 * and Playwright disposing routes during client-side navigation.
 *
 * Sequence that triggers the bug:
 * 1. Page loads → app fetches /api/entitlements/me, /api/items, /api/notifications
 *    (all intercepted by MSW via context.route())
 * 2. Test clicks "New Task" button → triggers hash-based navigation
 * 3. Navigation causes Playwright to dispose the in-flight route handlers
 * 4. MSW's async handler tries to call route.continue() on an already-disposed route
 * 5. Throws: "Error: route.continue: Route is already handled!"
 *
 * This is flaky by nature — it depends on timing. Running with multiple workers
 * or on CI (slower machines) increases the likelihood of hitting it.
 */
test.describe('Navigation with MSW handlers', () => {
    test('should navigate to new task page', async ({ page }) => {
        // Step 1: Navigate to the home page with a query parameter.
        // This triggers multiple API calls: entitlements, items, notifications
        // All are intercepted by @msw/playwright via context.route().
        await page.goto('http://localhost:4321/#/?query=technology');

        // Verify the search input has the query value
        await expect(page.getByTestId('search')).toHaveValue('technology');

        // Step 2: Click the "New Task" button.
        // This triggers a client-side navigation (hash change) to /app/intake/new.
        // While the API calls from Step 1 may still be in-flight (MSW handlers
        // are async with delays), the navigation causes Playwright to dispose
        // those in-flight routes — triggering the race condition.
        await page.getByTestId('new-task-button').click();

        // Step 3: Wait for navigation to complete
        await page.waitForURL(/\/app\/intake\/new(\?.*)?$/);
        expect(page.url()).toEqual('http://localhost:4321/#/app/intake/new');
    });

    test('should navigate to search results page', async ({ page }) => {
        // Same pattern: load page (triggers API calls) then immediately navigate
        await page.goto('http://localhost:4321/#/?query=technology');

        await page.getByTestId('search-button').click();
        await page.waitForURL(/\/search-results(\?.*)?$/);
        expect(page.url()).toEqual('http://localhost:4321/#/app/search-results?query=technology');
    });

    // Run the same navigation test multiple times to increase chances of
    // hitting the race condition (it's timing-dependent)
    for (let i = 1; i <= 10; i++) {
        test(`should navigate to new task page (attempt ${i})`, async ({ page }) => {
            await page.goto('http://localhost:4321/#/?query=test');
            await page.getByTestId('new-task-button').click();
            await page.waitForURL(/\/app\/intake\/new(\?.*)?$/);
            expect(page.url()).toEqual('http://localhost:4321/#/app/intake/new');
        });
    }
});
