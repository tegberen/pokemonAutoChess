// the asset pack writes a new version here each time the assets change. Players
// then keep every file that is still the same and download only the others
const CACHE_VERSION = "CACHE v6.10.1.2026-12-28.0"
const ASSETS_VERSION = CACHE_VERSION.replace("CACHE v", "")

const CACHE_NAME = "assets"

// the build lists the content hash of every asset here. The cached copy
// describes the files in the cache, the one on the server the current files
const MANIFEST_URL = "/assets-manifest.json"
const CLEANED_VERSION_URL = "/cleaned-assets-version"
const MANIFEST_CACHE_NAME = "assets-manifest"

/* a fetch that never settles leaves respondWith pending forever, which freezes
   the game on its loading screen with no way out but restarting the browser.
   Phaser's own load.xhr.timeout does not cover images, so this is the only
   place a timeout can be applied to them */
const NETWORK_TIMEOUT_MS = 30000

const MANIFEST_TIMEOUT_MS = 10000

const fetchWithTimeout = (request, timeoutMs = NETWORK_TIMEOUT_MS) => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  // a file can stay here through many updates, so it never comes from the
  // browser's own cache unless the server says that copy is still right
  return fetch(request, {
    signal: controller.signal,
    cache: "no-cache"
  }).finally(() => clearTimeout(timer))
}

// the version in a url changes with every update even when the file does not
const getCacheKey = (request) => {
  const url = new URL(request.url)
  if (url.searchParams.get("v") !== ASSETS_VERSION) return request
  url.searchParams.delete("v")
  return url.href
}

async function findCachedFile(cacheKey) {
  await waitForCleanCache()
  return caches.match(cacheKey, { cacheName: CACHE_NAME })
}

// Cache-first strategy
const cacheFirst = (event) => {
  const cacheKey = getCacheKey(event.request)
  event.respondWith(
    findCachedFile(cacheKey).then((cacheResponse) => {
      if (cacheResponse) return cacheResponse
      return fetchWithTimeout(event.request)
        .then((networkResponse) => {
          if (networkResponse.ok && networkResponse.status !== 206) {
            // do not cache errors or partial content
            return caches.open(CACHE_NAME).then((cache) => {
              try {
                cache.put(cacheKey, networkResponse.clone())
              } catch (err) {
                console.error(err)
                // ignore if could not be cached
              }
              return networkResponse
            })
          }
          return networkResponse
        })
        .catch(() =>
          // one retry, then fail definitively so the loader moves on instead
          // of waiting on a request that will never come back
          fetchWithTimeout(event.request).catch(
            () =>
              new Response("", {
                status: 504,
                statusText: "Service worker network timeout"
              })
          )
        )
    })
  )
}

async function fetchCurrentManifest() {
  try {
    const response = await fetchWithTimeout(MANIFEST_URL, MANIFEST_TIMEOUT_MS)
    const manifest = await response.json()
    // built before the last asset pack: its hashes are not those of the files
    return manifest.version === ASSETS_VERSION ? manifest : null
  } catch (err) {
    return null
  }
}

// the portraits share one hash per Pokemon, as in esbuild.js
const getManifestKey = (pathname) =>
  decodeURIComponent(pathname).replace(/^(\/assets\/portraits\/[^/]+)\/.*/, "$1")

// a new version answers requests before it is activated, and it is restarted
// many times after: whichever comes first cleans the cache, once per version
let cleaning = null
function waitForCleanCache() {
  cleaning ??= clearObsoleteFiles().catch((err) => {
    console.error(err)
    cleaning = null
  })
  return cleaning
}

async function clearObsoleteFiles() {
  const manifestCache = await caches.open(MANIFEST_CACHE_NAME)
  const cleanedVersion = await manifestCache.match(CLEANED_VERSION_URL)
  if (cleanedVersion && (await cleanedVersion.text()) === ASSETS_VERSION) return

  const cachesKeys = await caches.keys()
  await Promise.all(
    cachesKeys
      .filter((key) => key !== CACHE_NAME && key !== MANIFEST_CACHE_NAME)
      .map((oldCache) => caches.delete(oldCache))
  )
  const cachedManifest = await manifestCache.match(MANIFEST_URL)
  const previous = cachedManifest ? await cachedManifest.json() : null
  const current = await fetchCurrentManifest()

  // without both lists there is no telling which files are still right
  if (!previous || !current) {
    await caches.delete(CACHE_NAME)
  } else {
    const cache = await caches.open(CACHE_NAME)
    const isUnchanged = (url) => {
      const { pathname, searchParams } = new URL(url)
      const key = getManifestKey(pathname)
      return (
        !searchParams.has("v") &&
        current.files[key] !== undefined &&
        current.files[key] === previous.files[key]
      )
    }
    const obsoleteRequests = (await cache.keys()).filter(
      (request) => !isUnchanged(request.url)
    )
    await Promise.all(obsoleteRequests.map((request) => cache.delete(request)))
  }

  if (current) {
    await manifestCache.put(MANIFEST_URL, new Response(JSON.stringify(current)))
  } else {
    await manifestCache.delete(MANIFEST_URL)
  }
  await manifestCache.put(CLEANED_VERSION_URL, new Response(ASSETS_VERSION))
}

self.addEventListener("fetch", async (event) => {
  const url = event.request.url
  if (
    event.request.method === "GET" &&
    (url.includes("/assets/") ||
      url.includes("/SpriteCollab/") ||
      url.includes("/portraits-"))
  )
    cacheFirst(event)
})

self.addEventListener("install", function () {
  self.skipWaiting() // immediately activates this service worker
})

self.addEventListener("activate", (event) => {
  event.waitUntil(waitForCleanCache().then(() => self.clients.claim()))
})

self.addEventListener("message", async (event) => {
  if (event.data && event.data.type === "CACHE_STATUS") {
    const keys = await caches.keys()
    const clients = await self.clients.matchAll()
    clients.forEach((client) => {
      client.postMessage({
        type: "CACHE_STATUS",
        version: ASSETS_VERSION,
        cached: keys.includes(CACHE_NAME)
      })
    })
  }
})
