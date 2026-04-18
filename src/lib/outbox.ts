// Offline write queue for mutations the user makes while disconnected.
//
// Why this exists:
// - Workbox BackgroundSync only works for raw fetch() POSTs and the supabase-js
//   client wraps a lot of logic around the network call (retry, refresh token,
//   payload shaping). Replaying a raw cached request can corrupt data.
// - Instead, when a mutation fails because we're offline, we serialize the
//   *intent* (table + payload) into IndexedDB. When the browser comes back
//   online we replay each intent through the real supabase-js client so RLS,
//   auth refresh, and validation all run normally.
//
// Storage: idb-keyval (single key "outbox-v1" -> OutboxItem[]).
// Triggers: window "online" event + manual flush after a successful mutation.
import { get, set } from "idb-keyval";
import { supabase } from "@/integrations/supabase/client";

const KEY = "outbox-v1";

export type OutboxOperation =
  | { table: "food_logs"; op: "insert"; payload: Record<string, unknown> }
  | { table: "water_logs"; op: "upsert"; payload: Record<string, unknown>; onConflict?: string }
  | { table: "messages"; op: "insert"; payload: Record<string, unknown> }
  | { table: "meal_compliance_events"; op: "insert"; payload: Record<string, unknown> };

export interface OutboxItem {
  id: string;
  createdAt: number;
  attempts: number;
  lastError?: string;
  operation: OutboxOperation;
}

function isBrowser() {
  return typeof window !== "undefined" && typeof indexedDB !== "undefined";
}

async function readQueue(): Promise<OutboxItem[]> {
  if (!isBrowser()) return [];
  try {
    return (await get<OutboxItem[]>(KEY)) ?? [];
  } catch {
    return [];
  }
}

async function writeQueue(items: OutboxItem[]): Promise<void> {
  if (!isBrowser()) return;
  await set(KEY, items);
}

export async function getOutbox(): Promise<OutboxItem[]> {
  return readQueue();
}

export async function getOutboxCount(): Promise<number> {
  const q = await readQueue();
  return q.length;
}

export async function enqueue(operation: OutboxOperation): Promise<OutboxItem> {
  const item: OutboxItem = {
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    attempts: 0,
    operation,
  };
  const q = await readQueue();
  q.push(item);
  await writeQueue(q);
  notifyChange(q.length);
  return item;
}

export async function clearOutbox(): Promise<void> {
  await writeQueue([]);
  notifyChange(0);
}

async function executeItem(item: OutboxItem): Promise<{ ok: boolean; error?: string }> {
  const { table, op, payload } = item.operation;
  try {
    if (op === "insert") {
      const { error } = await supabase.from(table).insert(payload as never);
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    }
    if (op === "upsert") {
      const onConflict = "onConflict" in item.operation ? item.operation.onConflict : undefined;
      const { error } = await supabase
        .from(table)
        .upsert(payload as never, onConflict ? { onConflict } : undefined);
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    }
    return { ok: false, error: `Unsupported op ${op as string}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

let flushing = false;
export interface FlushResult {
  attempted: number;
  succeeded: number;
  failed: number;
  remaining: number;
}

/**
 * Replay queued mutations. Stops on the first item that fails with what looks
 * like a network error so we don't burn through retries while still offline.
 */
export async function flushOutbox(): Promise<FlushResult> {
  if (!isBrowser() || flushing) return { attempted: 0, succeeded: 0, failed: 0, remaining: 0 };
  flushing = true;
  try {
    let queue = await readQueue();
    let succeeded = 0;
    let failed = 0;
    let attempted = 0;
    const survivors: OutboxItem[] = [];

    for (const item of queue) {
      attempted++;
      const result = await executeItem(item);
      if (result.ok) {
        succeeded++;
        continue;
      }
      const updated: OutboxItem = {
        ...item,
        attempts: item.attempts + 1,
        lastError: result.error,
      };
      // Network-ish errors → keep in queue, stop draining (still offline)
      if (
        typeof navigator !== "undefined" &&
        !navigator.onLine
      ) {
        survivors.push(updated, ...queue.slice(queue.indexOf(item) + 1));
        failed++;
        break;
      }
      // Validation/RLS error after 5 attempts → drop to avoid permanent block
      if (updated.attempts >= 5) {
        failed++;
        console.warn("[outbox] dropping item after 5 failed attempts", updated);
        continue;
      }
      survivors.push(updated);
      failed++;
    }

    queue = survivors;
    await writeQueue(queue);
    notifyChange(queue.length);
    return { attempted, succeeded, failed, remaining: queue.length };
  } finally {
    flushing = false;
  }
}

// --- pub/sub for the UI badge ---
type Listener = (count: number) => void;
const listeners = new Set<Listener>();

function notifyChange(count: number) {
  listeners.forEach((l) => {
    try {
      l(count);
    } catch {
      /* ignore */
    }
  });
}

export function subscribeOutbox(listener: Listener): () => void {
  listeners.add(listener);
  void getOutboxCount().then(listener);
  return () => listeners.delete(listener);
}

// Auto-flush on reconnect. Safe to import multiple times (guarded).
let autoFlushBound = false;
export function bindAutoFlush() {
  if (!isBrowser() || autoFlushBound) return;
  autoFlushBound = true;
  window.addEventListener("online", () => {
    void flushOutbox();
  });
  // Best-effort flush on focus too — some platforms fire "online" late.
  window.addEventListener("focus", () => {
    if (navigator.onLine) void flushOutbox();
  });
  // Initial flush in case we loaded with pending items already online.
  if (navigator.onLine) void flushOutbox();
}
