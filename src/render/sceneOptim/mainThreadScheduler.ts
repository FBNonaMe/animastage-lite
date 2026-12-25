/** Yield texture uploads and other independent jobs between browser frames. */
export async function runWorkInSlices(tasks: readonly (() => unknown)[], budgetMs = 8) {
  let start = performance.now();
  for (const task of tasks) {
    await task();
    if (performance.now() - start >= budgetMs) {
      await new Promise(resolve => setTimeout(resolve, 0));
      start = performance.now();
    }
  }
}

export function scheduleIdleWork(task: () => void, timeout = 600) {
  if (typeof requestIdleCallback === 'function') {
    const id = requestIdleCallback(task, { timeout });
    return () => cancelIdleCallback(id);
  }
  const id = window.setTimeout(task, 16);
  return () => window.clearTimeout(id);
}
