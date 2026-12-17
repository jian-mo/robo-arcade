import load from '@mujoco/mujoco'
import { readFileSync, statSync } from 'node:fs'
import { REPLAY_BYTES } from '../src/core/evidence.ts'
import { judge } from './referee.ts'
import { isStage, stages } from '../src/core/stages.ts'

async function main() {
  const args = process.argv.slice(2)
  const stage = args[0] === '--stage' ? args.splice(0, 2)[1] : 'grab'
  if (!isStage(stage)) throw Error('Choose a scene from ' + stages.join(', '))
  const [schedule, ...paths] = args
  if (
    !schedule ||
    !/^([1-9]\d{0,5})(,[1-9]\d{0,5}){0,99}$/.test(schedule) ||
    !paths.length ||
    paths.length > 100
  )
    throw Error('Usage: npm run judge -- 1,2,3 path/to/layout1.json path/to/layout2.json')
  const files = paths.map((p) => {
    const file = statSync(p)
    if (!file.isFile() || file.size > REPLAY_BYTES)
      throw Error('Supply regular JSON files up to 128 KiB.')
    return readFileSync(p, 'utf8')
  })
  const report = judge(await load(), schedule.split(',').map(Number), files, stage)
  console.log(JSON.stringify(report, null, 2))
}
main().catch((e) => {
  console.error('Rejected:', e instanceof Error ? e.message : String(e))
  process.exitCode = 1
})
