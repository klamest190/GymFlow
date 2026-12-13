import type { BrowserContext, CDPSession, Page } from '@playwright/test';

// What the performance specs read out of the page. Times are taken inside the
// page (performance.now()), not by Playwright: a locator polls, and its
// polling interval would end up in the number.

interface PerfWindow {
  __perf: {
    /** Long tasks (> 50 ms): the main thread could not answer a tap. */
    longTasks: { start: number; duration: number }[];
    /** Input events slower than a frame, by interaction. */
    interactions: { id: number; name: string; start: number; duration: number }[];
    /** Page time of the most recent pointer or key input. */
    lastInput: number;
  };
}

/** Installs the observers before any of the app's code runs, on every page of the context. */
export async function installProbe(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const perf: PerfWindow['__perf'] = { longTasks: [], interactions: [], lastInput: 0 };
    (window as unknown as PerfWindow).__perf = perf;
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) perf.longTasks.push({ start: e.startTime, duration: e.duration });
    }).observe({ type: 'longtask', buffered: true });
    new PerformanceObserver(list => {
      // interactionId is in Chromium and the Event Timing spec, not yet in TypeScript's DOM types.
      for (const e of list.getEntries() as (PerformanceEventTiming & { interactionId?: number })[]) {
        if (e.interactionId) perf.interactions.push({ id: e.interactionId, name: e.name, start: e.startTime, duration: e.duration });
      }
    }).observe({ type: 'event', durationThreshold: 16, buffered: true } as PerformanceObserverInit);
    // The event's own time stamp: when the tap happened, not when a busy main
    // thread got round to it — the wait is part of what the user feels.
    for (const type of ['pointerdown', 'mousedown', 'keydown']) {
      addEventListener(type, (e) => { perf.lastInput = e.timeStamp; }, { capture: true });
    }
  });
}

/** Milliseconds since the page's navigation started. */
export const now = (page: Page) => page.evaluate(() => performance.now());

/**
 * Resolves with the page time at which `selector` first matches an element
 * that has a size (and, with `text`, contains it) — checked every frame. Start
 * it *before* the action that makes the element appear, so no time is lost
 * between the two.
 */
export function appears(page: Page, selector: string, { text = '', timeout = 120_000 } = {}): Promise<number> {
  return page.waitForFunction(({ sel, txt }) => {
    for (const el of Array.from(document.querySelectorAll(sel))) {
      const box = el.getBoundingClientRect();
      if (box.width > 0 && box.height > 0 && (el.textContent ?? '').includes(txt)) return performance.now();
    }
    return false;
  }, { sel: selector, txt: text }, { polling: 'raf', timeout }).then(handle => handle.jsonValue() as Promise<number>);
}

/** Page time of the most recent tap or key press. */
export const lastInput = (page: Page) => page.evaluate(() => (window as unknown as PerfWindow).__perf.lastInput);

/**
 * Total blocking time since `from`: every long task's time beyond 50 ms. The
 * time the app was frozen to a tap — Lighthouse's TBT.
 */
export const blockingSince = (page: Page, from: number) => page.evaluate((t) =>
  (window as unknown as PerfWindow).__perf.longTasks
    .filter(task => task.start >= t)
    .reduce((sum, task) => sum + Math.max(0, task.duration - 50), 0), from);

/** The longest single long task since `from`. */
export const longestTaskSince = (page: Page, from: number) => page.evaluate((t) =>
  Math.max(0, ...(window as unknown as PerfWindow).__perf.longTasks.filter(task => task.start >= t).map(task => task.duration)), from);

/**
 * The slowest interaction since `from`: from the tap or key press until the
 * next frame showed its result. Web Vitals call it INP; under 200 ms reads as
 * instant.
 */
export const slowestInteractionSince = (page: Page, from: number) => page.evaluate((t) => {
  const byId = new Map<number, number>();
  for (const e of (window as unknown as PerfWindow).__perf.interactions) {
    if (e.start >= t) byId.set(e.id, Math.max(byId.get(e.id) ?? 0, e.duration));
  }
  return Math.max(0, ...byId.values());
}, from);

/** Uncompressed bytes of JavaScript and CSS the page has loaded so far — what an old CPU has to parse. */
export const loadedCode = (page: Page) => page.evaluate(() => {
  const sum = { js: 0, css: 0 };
  for (const r of performance.getEntriesByType('resource') as PerformanceResourceTiming[]) {
    if (r.name.endsWith('.js')) sum.js += r.decodedBodySize;
    if (r.name.endsWith('.css')) sum.css += r.decodedBodySize;
  }
  return sum;
});

const MB = 1024 * 1024;

/** The JavaScript heap after a full garbage collection: what the app keeps, in MB. */
export async function retainedHeapMB(cdp: CDPSession): Promise<number> {
  await cdp.send('HeapProfiler.collectGarbage');
  const { usedSize } = await cdp.send('Runtime.getHeapUsage');
  return usedSize / MB;
}

/**
 * Samples the JavaScript heap while `work` runs and returns its peak in MB —
 * the moment an old phone with 2 GB would kill the WebView, if any.
 */
export async function peakHeapMB<T>(cdp: CDPSession, work: () => Promise<T>): Promise<{ result: T; peakMB: number }> {
  await cdp.send('Performance.enable');
  let peak = 0;
  let running = true;
  const sample = async () => {
    while (running) {
      const { metrics } = await cdp.send('Performance.getMetrics');
      peak = Math.max(peak, metrics.find(m => m.name === 'JSHeapUsedSize')?.value ?? 0);
      await new Promise(r => setTimeout(r, 100));
    }
  };
  const sampling = sample();
  try {
    const result = await work();
    return { result, peakMB: peak / MB };
  } finally {
    running = false;
    await sampling;
  }
}

/** One line per measurement in the test output, so a run is readable without the report. */
export function report(label: string, value: number, budget: number, unit: string): void {
  const ok = value <= budget ? 'ok  ' : 'OVER';
  console.log(`  ${ok} ${label.padEnd(46)} ${value.toFixed(unit === 'MB' ? 1 : 0).padStart(7)} ${unit}  (budget ${budget} ${unit})`);
}
