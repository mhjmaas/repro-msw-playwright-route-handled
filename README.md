# Reproduction: `@msw/playwright` "Route is already handled!" error

Minimal reproduction for [mswjs/playwright#35](https://github.com/mswjs/playwright/issues/35).

## The Problem

When using `@msw/playwright` to mock API calls in Playwright tests, a race condition occurs during client-side navigation:

```
Error: route.continue: Route is already handled!
```

### Root Cause

1. A page loads and the app fires multiple API requests (e.g. `/api/entitlements/me`, `/api/items`, `/api/notifications`)
2. All requests are intercepted by `@msw/playwright` via Playwright's `context.route()` — the handlers are **async** (they involve MSW's resolver pipeline)
3. The test immediately clicks a button that triggers **client-side navigation** (hash-based routing)
4. The navigation causes Playwright to **dispose in-flight route handlers**
5. The `@msw/playwright` async handler tries to call `route.continue()` or `route.fulfill()` on an already-disposed route
6. This throws: `Error: route.continue: Route is already handled!`

### Why It's Flaky

The error depends on timing — specifically whether the MSW async handler completes before Playwright disposes the route during navigation. This makes it:

- **More likely on CI** (slower machines, more timing variation)
- **More likely with multiple workers** (more contention)
- **Reproducible with specific test sequences** (page load + immediate navigation)

## Setup

This repo uses:
- **Vite** — simple dev server for a vanilla TypeScript SPA
- **Hash-based routing** — simulates Angular's `HashLocationStrategy` (`/#/path`)
- **Multiple API calls on page load** — entitlements, items, notifications (all mocked by MSW with small delays)
- **`@msw/playwright`** — intercepts API calls via Playwright's `context.route()`
- **Navigation button** — triggers a hash change while API calls are still in-flight

## App Structure

```
index.html          — SPA shell with toolbar (search + new task button)
src/main.ts         — Hash router, data fetching, page rendering
mocks/handlers.ts   — MSW request handlers with simulated delays
tests/fixtures.ts   — Playwright test fixtures with @msw/playwright (NO workaround)
tests/navigation.spec.ts — Tests that trigger the race condition
```

## How to Reproduce

```bash
# Install dependencies
npm install

# Install Playwright browsers
npx playwright install chromium

# Run the tests (may need multiple runs to trigger the flaky error)
npx playwright test

# Run with more workers to increase likelihood of race condition
npx playwright test --workers=5

# Run headed to observe the navigation
npx playwright test --headed

# Run in a loop to catch the flaky failure
for i in $(seq 1 10); do npx playwright test && echo "PASS $i" || echo "FAIL $i"; done
```

## Versions

| Package | Version |
|---------|---------|
| `@msw/playwright` | `^0.6.2` |
| `msw` | `^2.12.9` |
| `@playwright/test` | `^1.55.0` |
