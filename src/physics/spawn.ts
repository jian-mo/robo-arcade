export function createKernel() {
  return new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'mochi-physics' })
}
