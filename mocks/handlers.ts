import { http, HttpResponse, delay } from 'msw';

/**
 * Mock entitlements data (simulates what the real app fetches on every page load).
 */
const mockEntitlements = [
    { name: 'search_field_view', description: 'View the search field', type: 'UI' },
    { name: 'new_task_button_view', description: 'View the new task button', type: 'UI' },
];

/**
 * Mock items data.
 */
const mockItems = [
    { id: 1, name: 'Item 1' },
    { id: 2, name: 'Item 2' },
    { id: 3, name: 'Item 3' },
];

/**
 * Mock notifications data.
 */
const mockNotifications = [{ id: 1, message: 'Welcome', read: false }];

/**
 * Default MSW request handlers.
 *
 * These simulate the multiple API endpoints the real app hits on every route change.
 * The delay() calls simulate real network latency, which is key to reproducing the
 * race condition: the navigation fires while these handlers are still in-flight.
 */
export const handlers = [
    // Entitlements endpoint - called on every page load
    http.get('/api/entitlements/me', async () => {
        // Small delay to simulate network latency - this is what causes the race condition
        await delay(50);
        return HttpResponse.json(mockEntitlements);
    }),

    // Items endpoint - also fetched on page load
    http.get('/api/items', async () => {
        await delay(30);
        return HttpResponse.json(mockItems);
    }),

    // Notifications endpoint - also fetched on page load
    http.get('/api/notifications', async () => {
        await delay(40);
        return HttpResponse.json(mockNotifications);
    }),
];
