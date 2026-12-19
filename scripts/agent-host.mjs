// A new numeric agent for each trial. Trusted local code only.
// The worker receives no trial identifiers, world parameters or judge objects.
import { parentPort, workerData } from 'node:worker_threads'
const { default: decide } = await import('data:text/javascript;base64,' + workerData)
parentPort.on('message', async (frame) => parentPort.postMessage(await decide(frame)))
