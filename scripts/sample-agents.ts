import { writeFileSync, mkdirSync } from 'node:fs'
import { stages } from '../src/core/stages.ts'
import { houseRun } from '../src/core/workshop-bot.ts'
const commands = Object.fromEntries(stages.map((s) => [s, houseRun(s).commands.map((v) => v.command)]))
mkdirSync('.cache', { recursive: true })
for (const adaptive of [false, true]) {
  writeFileSync(
    '.cache/' + (adaptive ? 'dial' : 'fixed') + '.mjs',
    `
 const scripts=${JSON.stringify(commands)}
 let next=0
 export default function decide(frame){
 const command=scripts[frame.stage][next++]
 if(!command)return null
 ${
   adaptive
     ? `if(frame.gauge&&next===1){
 const [lo,hi]=frame.gauge.band
 command.xyz[2]=Math.round(110-500*(lo+hi))
 }`
     : ''
 }
 return {command}
 }`,
  )
}
