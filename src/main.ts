/**
 * Minimal SPA with hash-based routing that:
 * 1. Fetches entitlements from /api/entitlements/me on every page load
 * 2. Fetches additional data based on query params
 * 3. Has a "New Task" button that navigates to a different route
 *
 * This mimics the navigation pattern that triggers the
 * "Route is already handled!" error in @msw/playwright.
 */

const app = document.getElementById('app')!;
const loading = document.getElementById('loading')!;
const content = document.getElementById('content')!;
const searchInput = document.querySelector<HTMLInputElement>('[data-testid="search"]')!;
const searchButton = document.querySelector<HTMLButtonElement>('[data-testid="search-button"]')!;
const newTaskButton = document.querySelector<HTMLButtonElement>('[data-testid="new-task-button"]')!;

// ---- Hash-based router ----

function getHashPath(): string {
    const hash = window.location.hash.slice(1) || '/';
    return hash.split('?')[0];
}

function getHashParams(): URLSearchParams {
    const hash = window.location.hash.slice(1) || '/';
    const qIndex = hash.indexOf('?');
    return new URLSearchParams(qIndex >= 0 ? hash.slice(qIndex + 1) : '');
}

function navigateTo(path: string) {
    window.location.hash = '#' + path;
}

// ---- Data fetching (intercepted by MSW in tests) ----

async function fetchEntitlements(): Promise<unknown[]> {
    const res = await fetch('/api/entitlements/me');
    return res.json();
}

async function fetchItems(): Promise<unknown[]> {
    const res = await fetch('/api/items');
    return res.json();
}

async function fetchNotifications(): Promise<unknown[]> {
    const res = await fetch('/api/notifications');
    return res.json();
}

// ---- Page rendering ----

async function renderPage() {
    const path = getHashPath();
    const params = getHashParams();

    loading.style.display = 'block';
    content.style.display = 'none';

    // Always fetch entitlements (like the real app does on every route change)
    const entitlementsPromise = fetchEntitlements();

    // Also fetch additional data (simulates multiple concurrent API calls)
    const itemsPromise = fetchItems();
    const notificationsPromise = fetchNotifications();

    if (path === '/app/intake/new') {
        // New Task page
        const [entitlements] = await Promise.all([entitlementsPromise, itemsPromise, notificationsPromise]);
        loading.style.display = 'none';
        content.style.display = 'block';
        content.innerHTML = `<h2>New Task Page</h2><p>Entitlements loaded: ${(entitlements as unknown[]).length}</p>`;
    } else if (path === '/app/search-results') {
        // Search results page
        const query = params.get('query') || '';
        const [entitlements] = await Promise.all([entitlementsPromise, itemsPromise, notificationsPromise]);
        loading.style.display = 'none';
        content.style.display = 'block';
        content.innerHTML = `<h2>Search Results</h2><p>Query: ${query}</p><p>Entitlements: ${(entitlements as unknown[]).length}</p>`;
    } else {
        // Home page
        const query = params.get('query') || '';
        if (query) {
            searchInput.value = query;
        }
        const [entitlements] = await Promise.all([entitlementsPromise, itemsPromise, notificationsPromise]);
        loading.style.display = 'none';
        content.style.display = 'block';
        content.innerHTML = `<h2>Home</h2><p>Entitlements: ${(entitlements as unknown[]).length}</p>`;
    }
}

// ---- Event handlers ----

searchButton.addEventListener('click', () => {
    const query = searchInput.value;
    navigateTo(`/app/search-results?query=${encodeURIComponent(query)}`);
});

newTaskButton.addEventListener('click', () => {
    navigateTo('/app/intake/new');
});

// Listen for hash changes (client-side navigation)
window.addEventListener('hashchange', () => {
    renderPage();
});

// ---- Initial page render ----

// Read query from hash params on load
const initialParams = getHashParams();
const initialQuery = initialParams.get('query');
if (initialQuery) {
    searchInput.value = initialQuery;
}

renderPage();
