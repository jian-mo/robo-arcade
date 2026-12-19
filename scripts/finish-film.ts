import { readFileSync, existsSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { spawnSync } from 'node:child_process'
const folder = resolve(process.argv[2] ?? '')
const { fps, shots } = JSON.parse(readFileSync(join(folder, 'shots.json'), 'utf8'))
if (fps !== 25 || !Array.isArray(shots) || !shots.length || shots.length > 4502)
  throw Error('Invalid studio export')
for (let i = 0; i < shots.length; i++) {
  const file = join(folder, 'frames', 'shot-' + String(i).padStart(4, '0') + '.png')
  if (!existsSync(file)) throw Error('Waiting for frame ' + (i + 1) + ' of ' + shots.length)
}
const dest = join(folder, 'replay.mp4')
const r = spawnSync(
  'ffmpeg',
  [
    '-nostdin',
    '-n',
    '-loglevel',
    'error',
    '-framerate',
    '25',
    '-i',
    join(folder, 'frames', 'shot-%04d.png'),
    '-i',
    join(folder, 'effects.wav'),
    '-vf',
    'tpad=stop_mode=clone:stop_duration=2',
    '-shortest',
    '-c:v',
    'libx264',
    '-crf',
    '16',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    '-movflags',
    '+faststart',
    dest,
  ],
  { stdio: 'inherit' },
)
if (r.status !== 0)
  throw r.error ?? Error('Could not encode the clip. Check FFmpeg and the output path.')
console.log(dest)
