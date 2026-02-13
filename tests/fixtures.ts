import { test as baseTest } from '@playwright/test';
import { defineNetworkFixture, type NetworkFixture } from '@msw/playwright';
import { handlers } from '../mocks/handlers';

/**
 * Extended Playwright test with MSW network fixture.
 *
 * This setup mirrors the real-world pattern where @msw/playwright intercepts
 * all API calls via Playwright's context.route(). The issue occurs when:
 *
 * 1. A page loads and fires multiple API requests (all intercepted by MSW)
 * 2. The test immediately clicks a button that triggers client-side navigation
 * 3. The navigation causes Playwright to dispose in-flight routes
 * 4. The @msw/playwright async handler is still processing the route
 * 5. This throws: "Error: route.continue: Route is already handled!"
 *
 * @see https://github.com/mswjs/playwright/issues/35
 */

export { expect } from '@playwright/test';

interface AppFixtures {
    network: NetworkFixture;
}

export const test = baseTest.extend<AppFixtures>({
    network: [
        async ({ context }, use) => {
            const network = defineNetworkFixture({
                context,
                handlers,
            });

            await network.enable();
            await use(network);
            await network.disable();
        },
        {
            auto: true,
        },
    ],
});
