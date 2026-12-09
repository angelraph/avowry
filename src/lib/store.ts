// Tiny key-value helper: Upstash Redis REST when configured (Vercel KV names too), memory otherwise.

const URL_ = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
const mem = ((globalThis as { __avowryStore?: Map<string, string[] | number> }).__avowryStore ??= new Map());

export const hasRedis = () => !!(URL_ && TOKEN);

export async function redis(cmd: (string | number)[]): Promise<unknown> {
  const res = await fetch(URL_!, {
    method: "POST",
    headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify(cmd),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Store error ${res.status}`);
  return ((await res.json()) as { result: unknown }).result;
}

export async function pushJson(key: string, value: unknown, max = 2000): Promise<void> {
  const v = JSON.stringify(value);
  if (hasRedis()) {
    await redis(["LPUSH", key, v]);
    await redis(["LTRIM", key, 0, max - 1]);
    return;
  }
  const list = (mem.get(key) as string[] | undefined) ?? [];
  mem.set(key, [v, ...list].slice(0, max));
}

export async function incr(key: string): Promise<number> {
  if (hasRedis()) return Number(await redis(["INCR", key]));
  const n = ((mem.get(key) as number | undefined) ?? 0) + 1;
  mem.set(key, n);
  return n;
}

export async function getNumbers(keys: string[]): Promise<Record<string, number>> {
  if (!keys.length) return {};
  if (hasRedis()) {
    const vals = (await redis(["MGET", ...keys])) as (string | null)[];
    return Object.fromEntries(keys.map((k, i) => [k, Number(vals[i] ?? 0)]));
  }
  return Object.fromEntries(keys.map((k) => [k, Number((mem.get(k) as number | undefined) ?? 0)]));
}

const memKv = ((globalThis as { __avowryKv?: Map<string, { v: string; until: number }> }).__avowryKv ??= new Map());

export async function setJson(key: string, value: unknown, ttlSec: number): Promise<void> {
  const v = JSON.stringify(value);
  if (hasRedis()) {
    await redis(["SET", key, v, "EX", Math.max(60, Math.floor(ttlSec))]);
    return;
  }
  memKv.set(key, { v, until: Date.now() + ttlSec * 1000 });
}

export async function getJson<T>(key: string): Promise<T | null> {
  if (hasRedis()) {
    const r = (await redis(["GET", key])) as string | null;
    return r ? (JSON.parse(r) as T) : null;
  }
  const e = memKv.get(key);
  if (!e || e.until < Date.now()) return null;
  return JSON.parse(e.v) as T;
}

export async function delKey(key: string): Promise<void> {
  if (hasRedis()) {
    await redis(["DEL", key]);
    return;
  }
  memKv.delete(key);
  mem.delete(key);
}

const memSets = ((globalThis as { __avowrySets?: Map<string, Set<string>> }).__avowrySets ??= new Map());

export async function setAdd(key: string, member: string): Promise<void> {
  if (hasRedis()) {
    await redis(["SADD", key, member]);
    return;
  }
  memSets.set(key, (memSets.get(key) ?? new Set()).add(member));
}

export async function setRemove(key: string, member: string): Promise<void> {
  if (hasRedis()) {
    await redis(["SREM", key, member]);
    return;
  }
  memSets.get(key)?.delete(member);
}

export async function setMembers(key: string): Promise<string[]> {
  if (hasRedis()) return ((await redis(["SMEMBERS", key])) as string[] | null) ?? [];
  return [...(memSets.get(key) ?? [])];
}