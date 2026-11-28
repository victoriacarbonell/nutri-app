import { HttpError } from "./http-error";

// Limits failed logins so nobody can try passwords endlessly. Counted per IP
// and per email: per IP stops one attacker trying many accounts, per email
// stops many IPs trying one account. Kept in memory, which is enough for a
// single server instance; a restart clears it.

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES_PER_IP = 20;
const MAX_FAILURES_PER_EMAIL = 5;

interface Counter {
  count: number;
  resetAt: number;
}

const failures = new Map<string, Counter>();

function get(key: string, now: number): Counter | undefined {
  const counter = failures.get(key);
  if (counter && counter.resetAt <= now) {
    failures.delete(key);
    return undefined;
  }
  return counter;
}

function keys(ip: string, email: string): [string, string] {
  return [`ip:${ip}`, `email:${email}`];
}

/** Throws 429 if this IP or email has too many recent failed logins. */
export function assertLoginAllowed(ip: string, email: string): void {
  const now = Date.now();
  const [ipKey, emailKey] = keys(ip, email);
  const blocked = [get(ipKey, now), get(emailKey, now)]
    .map((c, i) => (c && c.count >= (i === 0 ? MAX_FAILURES_PER_IP : MAX_FAILURES_PER_EMAIL) ? c : null))
    .filter((c): c is Counter => c !== null);
  if (blocked.length) {
    const minutes = Math.ceil((Math.max(...blocked.map((c) => c.resetAt)) - now) / 60000);
    throw new HttpError(429, "too_many_attempts", `Demasiados intentos fallidos. Vuelve a intentarlo en ${minutes} min.`);
  }
}

export function recordLoginFailure(ip: string, email: string): void {
  const now = Date.now();
  for (const key of keys(ip, email)) {
    const counter = get(key, now);
    if (counter) counter.count += 1;
    else failures.set(key, { count: 1, resetAt: now + WINDOW_MS });
  }
  // Drop expired entries now and then so the map can't grow without bound.
  if (failures.size > 10_000) {
    for (const [key, counter] of failures) if (counter.resetAt <= now) failures.delete(key);
  }
}

/** A successful login clears the email's counter (the IP's stays, on purpose). */
export function recordLoginSuccess(email: string): void {
  failures.delete(`email:${email}`);
}
