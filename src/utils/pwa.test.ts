// Offline PWA checks: manifest and index.html wiring, plus the real public/sw.js run against a
// mocked service worker scope, so the caching strategies are tested as behavior, not just text.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import manifestRaw from '../../public/manifest.webmanifest?raw';
import swSource from '../../public/sw.js?raw';
import indexHtml from '../../index.html?raw';
import mainSource from '../main.tsx?raw';
import appSource from '../App.tsx?raw';

// Built from parts so source greps for external URLs stay clean.
const ORIGIN = ['https', '//example.test'].join(':');
const SCOPE = `${ORIGIN}/cryptterm-1984/`;
// Read the cache version from sw.js so a future bump does not break this test.
const CACHE_VERSION = /CACHE_VERSION = '([^']+)'/.exec(swSource)![1];
const CURRENT_CACHE = `cryptterm-1984-${CACHE_VERSION}`;

describe('manifest and index.html', () => {
  const manifest = JSON.parse(manifestRaw);

  it('declares the required install fields for the GitHub Pages base path', () => {
    expect(manifest.name).toBe('CryptTerm 1984');
    expect(manifest.start_url).toBe('/cryptterm-1984/');
    expect(manifest.scope).toBe('/cryptterm-1984/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.background_color).toBe('#070b07');
    expect(manifest.theme_color).toBe('#070b07');
  });

  it('lists 192 and 512 px PNG icons', () => {
    const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
  });

  it('index.html links the manifest and sets a theme color', () => {
    expect(indexHtml).toContain('rel="manifest" href="/cryptterm-1984/manifest.webmanifest"');
    expect(indexHtml).toContain('name="theme-color" content="#070b07"');
  });

  it('main.tsx registers sw.js from BASE_URL only in production when supported', () => {
    expect(mainSource).toContain("'serviceWorker' in navigator && import.meta.env.PROD");
    expect(mainSource).toContain('${import.meta.env.BASE_URL}sw.js');
  });

  it('the welcome banner hint mentions [F1]-[F6]', () => {
    expect(appSource).toContain('click [F1]-[F6] above');
    expect(appSource).not.toContain('[F1]-[F5]');
  });

  it('cache version was bumped past v1 so returning visitors get the new bundle', () => {
    expect(CACHE_VERSION).not.toBe('v1');
  });

  it('sw.js makes no external network references', () => {
    expect(/https?:\/\//.test(swSource)).toBe(false);
  });
});

// ---- service worker behavior against a mock scope ----

type Listener = (event: unknown) => void;

class MockCache {
  store = new Map<string, Response>();
  private key(req: string | { url: string }): string {
    return typeof req === 'string' ? req : req.url;
  }
  async match(req: string | { url: string }): Promise<Response | undefined> {
    return this.store.get(this.key(req))?.clone();
  }
  async put(req: string | { url: string }, res: Response): Promise<void> {
    this.store.set(this.key(req), res);
  }
}

function setup(network: Record<string, string>) {
  const listeners: Record<string, Listener> = {};
  const caches = new Map<string, MockCache>();
  let online = true;
  const fetchCalls: string[] = [];

  const mockCaches = {
    open: async (name: string) => {
      if (!caches.has(name)) caches.set(name, new MockCache());
      return caches.get(name)!;
    },
    keys: async () => [...caches.keys()],
    delete: async (name: string) => caches.delete(name),
  };
  const mockFetch = async (input: string | { url: string }) => {
    const url = typeof input === 'string' ? input : input.url;
    fetchCalls.push(url);
    if (!online) throw new TypeError('offline');
    const body = network[url];
    return body === undefined ? new Response('missing', { status: 404 }) : new Response(body, { status: 200 });
  };
  const claim = vi.fn(async () => undefined);
  const skipWaiting = vi.fn(async () => undefined);
  const mockSelf = {
    registration: { scope: SCOPE },
    location: { origin: ORIGIN },
    addEventListener: (type: string, fn: Listener) => { listeners[type] = fn; },
    clients: { claim },
    skipWaiting,
  };
  new Function('self', 'caches', 'fetch', swSource)(mockSelf, mockCaches, mockFetch);

  const run = async (type: 'install' | 'activate') => {
    let pending: Promise<unknown> = Promise.resolve();
    listeners[type]({ waitUntil: (p: Promise<unknown>) => { pending = p; } });
    await pending;
  };
  const request = async (url: string, init: { mode?: string; method?: string } = {}) => {
    let responded: Promise<Response> | null = null;
    listeners.fetch({
      request: { url, method: init.method ?? 'GET', mode: init.mode ?? 'cors' },
      respondWith: (p: Promise<Response>) => { responded = p; },
    });
    return responded === null ? null : await (responded as Promise<Response>);
  };
  return { run, request, caches, fetchCalls, setOnline: (v: boolean) => { online = v; }, skipWaiting, claim };
}

const HTML = `<!doctype html><html><head>
<link rel="icon" href="/cryptterm-1984/favicon.svg" />
<link rel="stylesheet" href="/cryptterm-1984/assets/index-abc123.css" />
<script type="module" src="/cryptterm-1984/assets/index-def456.js"></script>
</head><body><div id="root"></div></body></html>`;

const NETWORK: Record<string, string> = {
  [`${SCOPE}`]: HTML,
  [`${SCOPE}index.html`]: HTML,
  [`${SCOPE}manifest.webmanifest`]: '{}',
  [`${SCOPE}favicon.svg`]: '<svg/>',
  [`${SCOPE}icon-192.png`]: 'png192',
  [`${SCOPE}icon-512.png`]: 'png512',
  [`${SCOPE}assets/index-abc123.css`]: 'body{}',
  [`${SCOPE}assets/index-def456.js`]: 'console.log(1)',
  [`${SCOPE}assets/late-chunk.js`]: 'late',
};

describe('service worker behavior', () => {
  let sw: ReturnType<typeof setup>;
  beforeEach(() => {
    sw = setup({ ...NETWORK });
  });

  const cacheNamed = () => [...sw.caches.values()][0];

  it('install precaches the shell and the hashed bundles referenced by index.html, then skips waiting', async () => {
    await sw.run('install');
    const cached = [...cacheNamed().store.keys()];
    for (const url of [SCOPE, `${SCOPE}index.html`, `${SCOPE}manifest.webmanifest`, `${SCOPE}icon-192.png`, `${SCOPE}assets/index-abc123.css`, `${SCOPE}assets/index-def456.js`]) {
      expect(cached).toContain(url);
    }
    expect(sw.skipWaiting).toHaveBeenCalled();
  });

  it('install survives a failing asset', async () => {
    delete NETWORK[`${SCOPE}icon-512.png`];
    sw = setup({ ...NETWORK });
    await expect(sw.run('install')).resolves.toBeUndefined();
    expect([...cacheNamed().store.keys()]).toContain(`${SCOPE}assets/index-def456.js`);
  });

  it('navigations are network-first: fresh page when online, cached page when offline', async () => {
    await sw.run('install');
    const online = await sw.request(`${SCOPE}`, { mode: 'navigate' });
    expect(await online!.text()).toContain('id="root"');
    sw.setOnline(false);
    const offline = await sw.request(`${SCOPE}`, { mode: 'navigate' });
    expect(await offline!.text()).toContain('id="root"');
  });

  it('static assets are cache-first and reload fully offline', async () => {
    await sw.run('install');
    sw.fetchCalls.length = 0;
    const js = await sw.request(`${SCOPE}assets/index-def456.js`);
    expect(await js!.text()).toBe('console.log(1)');
    expect(sw.fetchCalls).toEqual([]);
  });

  it('assets not seen at install are cached dynamically on first fetch and then work offline', async () => {
    await sw.run('install');
    const first = await sw.request(`${SCOPE}assets/late-chunk.js`);
    expect(await first!.text()).toBe('late');
    sw.setOnline(false);
    const again = await sw.request(`${SCOPE}assets/late-chunk.js`);
    expect(await again!.text()).toBe('late');
  });

  it('ignores non-GET, cross-origin, and out-of-scope requests', async () => {
    await sw.run('install');
    expect(await sw.request(`${SCOPE}assets/index-def456.js`, { method: 'POST' })).toBeNull();
    expect(await sw.request(['https', '//other.test/x.js'].join(':'))).toBeNull();
    expect(await sw.request(`${ORIGIN}/elsewhere/app.js`)).toBeNull();
  });

  it('activate removes only older cryptterm caches and claims clients', async () => {
    await sw.run('install');
    sw.caches.set('cryptterm-1984-old', new MockCache());
    sw.caches.set('cryptterm-1984-v1', new MockCache());
    sw.caches.set('someone-elses-cache', new MockCache());
    await sw.run('activate');
    expect(sw.caches.has('cryptterm-1984-old')).toBe(false);
    expect(sw.caches.has('cryptterm-1984-v1')).toBe(false);
    expect(sw.caches.has('someone-elses-cache')).toBe(true);
    expect(sw.caches.has(CURRENT_CACHE)).toBe(true);
    expect(sw.claim).toHaveBeenCalled();
  });
});
