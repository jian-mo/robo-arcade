/** One controller decision. No simulator references or hidden ground truth. */
import type { Observation } from './lab.ts'
import type { Command } from './core/protocol.ts'
export type Profile = 'sensors' | 'no-touch' | 'no-dial' | 'memoryless'
export type Input = Omit<Observation, 'force' | 'pads' | 'torques' | 'contacts' | 'gauge' | 'needle'> &
  Partial<Pick<Observation, 'force' | 'pads' | 'torques' | 'contacts' | 'gauge' | 'needle'>> & {
    objective: string
  }
export type Decision = { command?: Command; ticks?: number } | null
export type Agent = (frame: Input) => Decision | Promise<Decision>
