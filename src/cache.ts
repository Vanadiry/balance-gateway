const INTERNAL_ORIGIN = "https://balance-gateway.internal";

// 用 Cache API 做短 TTL 缓存
// ttlSeconds <= 0 或运行时没有 caches 时直接穿透
export async function withCache<T>(
    key: string,
    ttlSeconds: number,
    loader: () => Promise<T>,
    cacheable: (value: T) => boolean = () => true,
): Promise<{ value: T; cached: boolean }> {
    if (ttlSeconds <= 0 || typeof caches === "undefined") {
        return { value: await loader(), cached: false };
    }

    const cache = caches.default;
    const request = new Request(`${INTERNAL_ORIGIN}/${encodeURIComponent(key)}`);
    const hit = await cache.match(request);
    if (hit) {
        return { value: (await hit.json()) as T, cached: true };
    }

    const value = await loader();
    if (!cacheable(value)) {
        return { value, cached: false };
    }
    const response = new Response(JSON.stringify(value), {
        headers: {
            "content-type": "application/json",
            "cache-control": `max-age=${Math.floor(ttlSeconds)}`,
        },
    });
    await cache.put(request, response.clone());
    return { value, cached: false };
}
