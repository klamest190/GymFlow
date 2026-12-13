import type { CDPSession, Page } from '@playwright/test';

// The device the performance budgets are measured on: the slowest iPhone the
// app still installs on. Copied from SentiaFlow (2026-12-13), so the three apps
// measure against the same phone with the same calibration. If it runs well there, it runs well on every iPhone
// in between.
//
// Chromium stands in for it, the only engine Playwright can slow down
// (Emulation.setCPUThrottlingRate). The rate is not a fixed number: it is
// calibrated against the machine the test runs on, so a fast Mac and a slow CI
// runner both end up at the same speed — the phone's.
//
// How: a fixed piece of JavaScript work (BENCHMARK below) takes REFERENCE_MS on
// the reference machine. Geekbench 6 single-core scores say how much slower
// the phone is than that machine, which gives the time the work takes on the
// phone. The rate is that time over the time the work takes here.
//
// What this is not: WKWebView runs JavaScriptCore, Chromium runs V8, and a
// throttled CPU is not a phone with too little RAM or a hot, throttling chip.
// The numbers are an approximation that is good at one thing — telling when a
// change made the app slower on an old phone. Real devices stay the last word
// (docs/release/device-test.md, Xcode Instruments on a device).

export interface DeviceProfile {
  name: string;
  chip: string;
  /** Geekbench 6 single-core, rounded. JavaScript runs on one core. */
  score: number;
  /** RAM of the device. WKWebView's content process is killed well before it. */
  ramGB: number;
  viewport: { width: number; height: number };
  deviceScaleFactor: number;
}

/** The oldest iPhone that runs iOS 16.4 — GymFlow's deployment target, as in SentiaFlow and Vitae. */
export const IPHONE_8: DeviceProfile = {
  name: 'iPhone 8 / SE (2nd gen)',
  chip: 'A11',
  score: 900,
  ramGB: 2,
  viewport: { width: 375, height: 667 },
  deviceScaleFactor: 2,
};

/** The machine REFERENCE_MS was measured on, and its Geekbench 6 single-core score. */
const REFERENCE = { machine: 'Apple M3', score: 3050 };
/** BENCHMARK's median on the reference machine, headless Chromium, unthrottled. */
const REFERENCE_MS = 40.5;

/**
 * A fixed mix of what a React screen does: allocate objects, read and write
 * properties, build strings, sort, round-trip JSON. Runs in the page.
 */
function BENCHMARK(): number {
  const t0 = performance.now();
  let checksum = 0;
  for (let round = 0; round < 50; round++) {
    const rows = [];
    for (let i = 0; i < 4000; i++) rows.push({ id: `row-${i}`, value: (i * 7919) % 1000, tags: [i % 3, i % 5] });
    rows.sort((a, b) => a.value - b.value || a.id.localeCompare(b.id));
    const map = new Map(rows.map(r => [r.id, r]));
    let text = '';
    for (let i = 0; i < 4000; i += 7) text += map.get(`row-${i}`)!.value.toString(36);
    const copy = JSON.parse(JSON.stringify(rows.slice(0, 1500))) as typeof rows;
    checksum += text.length + copy.reduce((sum, r) => sum + r.tags[0], 0);
  }
  if (checksum < 0) throw new Error('unreachable');
  return performance.now() - t0;
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** The benchmark's median here, after two runs to let the JIT warm up. */
async function measure(page: Page): Promise<number> {
  const runs: number[] = [];
  for (let i = 0; i < 9; i++) runs.push(await page.evaluate(BENCHMARK));
  return median(runs.slice(2));
}

/** The benchmark's time on the phone. */
export const deviceMs = (device: DeviceProfile) => REFERENCE_MS * (REFERENCE.score / device.score);

export interface Throttle {
  rate: number;
  /** The benchmark under the throttle, to show the calibration held. */
  checkMs: number;
  targetMs: number;
}

/**
 * Slows this page's CPU down to the device's speed and returns the rate. Call
 * it on a page that is already open (any URL): the throttle stays for the
 * page's life, across navigations.
 */
export async function throttleTo(page: Page, cdp: CDPSession, device: DeviceProfile): Promise<Throttle> {
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const here = await measure(page);
  const targetMs = deviceMs(device);
  // Never faster than the machine itself; a cap keeps a hiccup during the
  // calibration from producing an absurd rate.
  const rate = Math.min(Math.max(targetMs / here, 1), 30);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  const checkMs = await measure(page);
  return { rate, checkMs, targetMs };
}

/**
 * Fails when the page no longer runs at the device's speed. A navigation into
 * another renderer process (a new origin) silently drops the throttle, and
 * every number after it would be the Mac's.
 */
export async function assertStillThrottled(page: Page, throttle: Throttle): Promise<void> {
  const ms = await measure(page);
  if (ms < throttle.targetMs * 0.7) {
    throw new Error(`CPU throttle lost: benchmark ${ms.toFixed(0)} ms, device ${throttle.targetMs.toFixed(0)} ms`);
  }
}

/** For calibrating REFERENCE_MS on a new reference machine: `PERF_CALIBRATE=1`. */
export async function referenceMs(page: Page): Promise<number> {
  return measure(page);
}
