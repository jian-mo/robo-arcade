import WorkerConstructor from './worker.ts?worker&inline'
export function createKernel() {
  return new WorkerConstructor({ name: 'mochi-physics' })
}
