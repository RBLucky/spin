
/** A stalled asset must never leave a disabled Play button with no explanation. */
export function withTimeout<T>(task: Promise<T>, label: string, milliseconds = 45_000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} took too long to load. Reload to retry.`)), milliseconds);
    task.then(value => { clearTimeout(timer); resolve(value); }, error => { clearTimeout(timer); reject(error); });
  });
}
