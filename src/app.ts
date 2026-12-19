import './style.css'
import './mobile.css'
import './arcade.css'
import './leaderboard.css'
import './season.css'
import './jukebox.css'
import { firstMove, collect } from './ui/medals'
import { teamDisplay, initTeams } from './ui/teams'
import { chuteStage, slideDuration, railStage, departureDuration } from './core/delivery'
import { par } from './core/story'
import { cue as launchCue } from './physics/launch'
import { gameInfo, nextStage, selectedStage, setStage, type Stage } from './core/stages'
import { chooseScene, sceneHeading, stamp } from './ui/scenes'
import { leaderboard } from './ui/leaderboard'
import { type Rival } from './core/workshop-bot'
import { verdict } from './core/leaderboard'
import { createKernel } from './physics/spawn'
import { createView, type View } from './render/view'
import { profile } from './core/film'
import { challengeURL, dailyLayout, initialLayout } from './core/challenge'
import { parseRecord, REPLAY_BYTES } from './core/evidence'
import {
  HZ,
  STRIDE,
  MAX_TICKS,
  type Request,
  type Reply,
  type Frame,
  type Evidence,
  type Command,
} from './core/protocol'
import { controls } from './ui/controls'
import { Timeline, blend } from './ui/timeline'
const motion = new Timeline()
import {
  $,
  all,
  button,
  dialog,
  download,
  iconButton,
  initIcons,
  modal,
  notify,
  select,
  text,
  time,
} from './ui/dom'
import { guide } from './ui/guide'
import { sensors } from './ui/sensors'
import { metrics, milestones } from './ui/summary'
import { recent, save } from './ui/storage'
import { choosePilot } from './ui/scores'
import { arcadeSound } from './ui/audio'

initIcons()
const sensorFrame = sensors()
const canvas = $<HTMLCanvasElement>('scene')
const inputs = $<HTMLFieldSetElement>('inputs')
const worker = createKernel()
let rehearsal:
  | {
      worker: Worker
      frames: Frame[]
      live?: Frame
      stage: Stage
      seed: number
      paused: boolean
      arrived: boolean
      tick: number
    }
  | undefined
const post = (m: Request) => (rehearsal?.worker ?? worker).postMessage(m)
let world: Awaited<ReturnType<typeof createView>> | undefined
let live: Frame | undefined
let stage: Stage = selectedStage(new URL(location.href)),
  requestedStage: Stage | undefined
let opponent: Rival | undefined, requestedOpponent: Rival | undefined
let generation = 0
let paused = false,
  seed = initialLayout(new URL(location.href)),
  waiting = true,
  failed = false,
  dirty = false
let clip: Frame[] | undefined, source: Evidence | undefined, requestedSeed: number | undefined
let taking = false,
  playing = false,
  clipPos = 0,
  lastTick = 0
let previousMode = '',
  lastPainted: Frame | undefined
const scrub = $<HTMLInputElement>('scrub')
const tail = (f?: Frame) => !!f && f.phase !== 'playing' && f.phase !== 'ready'
const audio = arcadeSound()
let arrived = false,
  replayDrop = Infinity
let finale: number | undefined
let slideFrame = 0
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
function clearReward() {
  cancelAnimationFrame(slideFrame)
  $('celebration').hidden = true
  if (finale !== undefined) {
    finale = undefined
    redraw()
  }
  audio.cancel()
}
function award(score: number, game: Stage = stage) {
  text('celebration', score + ' points')
  $('celebration').hidden = false
  audio.background()
  audio.play('prize')
  // The physical cabinet can finish emptying underneath the workbench
  // while results are visible. No extra camera shot or input lock.
  const duration = railStage(game) ? departureDuration : chuteStage(game) ? slideDuration : 0
  if (duration && !reduced.matches && !document.hidden) {
    const start = performance.now()
    const slide = (now: number) => {
      finale = Math.min(duration, Math.max(0, (now - start) / 1000))
      redraw()
      if (finale < duration) slideFrame = requestAnimationFrame(slide)
    }
    slideFrame = requestAnimationFrame(slide)
  }
}
// Count actual prerequisites. Network, physics and GPU initialization can
// complete in any order, so the status describes the next unfinished part.
const tasks = {
  app: 'Loading Robo Arcade…',
  fonts: 'Setting the signs…',
  graphics: 'Starting graphics…',
  arm: 'Loading the robot arm…',
  cloth: 'Loading the fabrics…',
  cabinet: 'Building the cabinet…',
  physics: 'Starting the simulation…',
  draw: 'Lighting the shop…',
}
const todo = new Set(Object.keys(tasks) as (keyof typeof tasks)[])
const opening = $<HTMLDialogElement>('loading')
opening.oncancel = (e) => e.preventDefault()
opening.showModal()
let chosen = false
function enter() {
  if (failed || todo.size || !chosen) return
  opening.close()
  opening.hidden = true
}
for (const [id, pilot] of [
  ['humanPilot', 'Human'],
  ['robotPilot', 'AI'],
] as const) {
  $(id).onclick = () => {
    if (failed) return
    choosePilot(pilot)
    chosen = true
    $('pilotChoice').hidden = true
    enter()
  }
}
const meter = $<HTMLProgressElement>('loadMeter')
meter.max = todo.size
function loaded(step: keyof typeof tasks) {
  if (failed || !todo.delete(step)) return
  meter.value = meter.max - todo.size
  const next = todo.values().next().value
  if (next) text('loadStep', tasks[next])
}
function fatal(msg: string) {
  clearReward()
  failed = true
  panel.clear()
  text('status', 'Unavailable')
  opening.hidden = false
  if (!opening.open) opening.showModal()
  $('pilotChoice').hidden = true
  $('startup').hidden = true
  text('loaderText', msg)
  $('reload').hidden = false
  inputs.disabled = true
  worker.terminate()
}
$('reload').onclick = () => location.reload()
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  fatal('Graphics context lost. Reload to restart the arena.')
})
function stop() {
  if (panel.abort()) return
  if (!clip && live?.busy) post({ type: 'stop' })
  else if (document.body.classList.contains('expanded')) $('expand').click()
}
const panel = controls(
  () => (opening.open || clip || !world ? undefined : live),
  (commands: Command[]) => {
    if (!world || waiting || paused || clip || live?.busy || !live || tail(live)) return
    waiting = true
    inputs.disabled = true
    post({ type: 'queue', commands })
    world?.clearMarker()
    panel.measure()
  },
  stop,
  (m) => {
    if (m.type === 'drive' && !live?.jogging) {
      world?.clearMarker()
      panel.measure()
    }
    post(m)
  },
  () =>
    !!world &&
    !!live &&
    !tail(live) &&
    (!live.busy || live.jogging) &&
    !paused &&
    !clip &&
    !waiting &&
    !failed,
)
let camera: View = 'free'
function cameraMenu(open: boolean) {
  $('stage').classList.toggle('picking', open)
  $('camToggle').setAttribute('aria-expanded', String(open))
}
$('camToggle').onclick = () => cameraMenu($('camToggle').getAttribute('aria-expanded') !== 'true')
document.addEventListener(
  'pointerdown',
  (event) => {
    if (
      $('stage').classList.contains('picking') &&
      !(event.target as Element).closest('.cams,#camToggle')
    )
      cameraMenu(false)
  },
  true,
)
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') cameraMenu(false)
})
// A rotation must never turn a captured press into a stuck arm command.
matchMedia('(orientation:landscape)').addEventListener('change', () => {
  panel.abort()
  cameraMenu(false)
  redraw()
})
function secondCamera() {
  return camera === 'wrist' ? 'front' : 'wrist'
}
const setView = (name: View) => {
  camera = name
  $('freeTools').hidden = name !== 'free'
  $('mini').querySelector('span')!.textContent = secondCamera() === 'front' ? 'Front' : 'Wrist'
  const btn = document.querySelector<HTMLButtonElement>('[data-cam="' + name + '"]')!
  text('cameraName', btn.textContent!.trim())
  cameraMenu(false)
  select('[data-cam]', btn)
  world?.change(name)
}
for (const mode of ['orbit', 'pan'] as const) {
  $(mode).onclick = () => {
    if (!world || taking) return
    select('#orbit, #pan', $(mode))
    world.free.mode(mode)
    cameraMenu(false)
  }
}
$('zoomIn').onclick = () => world?.free.zoom(0.8)
$('zoomOut').onclick = () => world?.free.zoom(1.25)
$('resetCamera').onclick = () => {
  if (!taking) {
    world?.free.reset()
    cameraMenu(false)
    select('#orbit, #pan', $('orbit'))
  }
}
all('[data-cam]').forEach(
  (b) =>
    (b.onclick = () => {
      if (!taking) setView(b.dataset.cam as View)
    }),
)
const compactView = matchMedia(
  '(max-width: 740px), (max-width: 1200px) and (any-pointer: coarse), (max-height: 490px)',
)
let insetChosen = false
function setInset(on: boolean) {
  $('mini').hidden = !on
  $('moveInset').hidden = !on
  $('inset').setAttribute('aria-pressed', String(on))
  world?.inset(on)
}
setInset(!compactView.matches)
compactView.addEventListener('change', () => {
  if (!insetChosen) setInset(!compactView.matches)
})
$('inset').onclick = () => {
  if (!world || taking) return
  insetChosen = true
  setInset($('mini').hidden)
}
$('mini').onclick = () => {
  if (!taking) setView(secondCamera())
}
$('moveInset').onclick = () => {
  $('stage').classList.toggle('swap')
  redraw()
}
$('guides').onclick = () => {
  if (!world || taking) return
  const on = $('guides').getAttribute('aria-pressed') === 'false'
  $('guides').setAttribute('aria-pressed', String(on))
  world.guides(on)
}
canvas.onclick = (e) => {
  if (!world || clip || live?.busy || tail(live)) return
  const p = world.measure(e.clientX, e.clientY)
  if (p === 'jukebox') {
    if (!document.body.classList.contains('expanded')) $('jukebox').click()
    return
  }
  if (p) panel.measure(p)
  else {
    panel.measure()
    world.clearMarker()
    notify('Click the arm, toy or deck to measure a point.')
  }
}
$('expand').onclick = () => {
  const on = document.body.classList.toggle('expanded')
  iconButton('expand', on ? 'Minimize' : 'Maximize', on ? 'Restore controls' : 'Expand arena')
}
function setOpponent(value?: Rival) {
  opponent = value
  $('opponent').hidden = !value
  text('opponent', value ? 'Beat ' + value.nickname + ' · ' + value.score + ' pts' : '')
}
function init(next: number, game: Stage = stage, rival?: Rival) {
  if (failed) return
  generation++
  setOpponent(rival)
  clearReward()
  arrived = false
  $('instruments').hidden = true
  $('sensors').setAttribute('aria-expanded', 'false')
  motion.reset()
  waiting = true
  paused = false
  previousMode = ''
  live = undefined
  lastPainted = undefined
  seed = next
  stage = game
  teamDisplay(game, next)
  sceneHeading(game)
  if (location.protocol === 'http:' || location.protocol === 'https:') {
    const u = new URL(location.href)
    u.searchParams.delete('daily')
    u.searchParams.delete('rival')
    if (rival) u.searchParams.set('rival', rival.id)
    u.searchParams.set('layout', String(next))
    setStage(u, stage)
    history.replaceState(null, '', u.href)
  }
  $('outcome').hidden = $('replay').hidden = true
  $('liveControls').hidden = false
  panel.reset()
  panel.measure()
  world?.clearMarker()
  $('resetCamera').click()
  setView('free')
  $('chuteNotice').hidden = true
  $('probe').hidden = false
  inputs.disabled = true
  text('layout', 'Layout ' + next)
  text('hint', 'Beat the clock · ' + par[stage] + 's for gold')
  text('status', 'Loading')
  $('stageState').hidden = true
  post({ type: 'init', seed, stage })
}
function startNew(n: number, game: Stage = stage, rival?: Rival) {
  if (live?.phase === 'playing') {
    requestedSeed = n
    requestedStage = game
    requestedOpponent = rival
    post({ type: 'end' })
  } else init(n, game, rival)
}
async function copyChallenge(layout: number) {
  const url = challengeURL(new URL(location.href), layout, stage)
  try {
    await navigator.clipboard.writeText(url)
    notify('Copied link to layout ' + layout)
  } catch {
    dialog(
      'Share layout ' + layout,
      '<p>This link opens the same starting position. Copy it to challenge someone.</p><input id="challengeLink" aria-label="Layout link" readonly />',
    )
    const input = $<HTMLInputElement>('challengeLink')
    input.value = url
    input.select()
  }
}
function askReset() {
  dialog(
    'New run',
    `<p>Pick a layout from 1 to 999999. Everyone gets the same daily challenge until midnight UTC.</p><form id="startForm"><label>Layout number<input required min="1" max="999999" type="number" id="nextSeed" value="${seed}"></label><button type="button" id="shuffle">Shuffle</button><button type="button" id="daily">Today’s layout</button><button type="submit" class="primary">Start layout</button></form><p>${live?.phase === 'playing' ? 'Your current run will be saved.' : ''}</p>`,
  )
  const field = $<HTMLInputElement>('nextSeed')
  $('daily').onclick = () => {
    field.value = String(dailyLayout())
  }
  $('shuffle').onclick = () => (field.value = String(Math.floor(Math.random() * 999999) + 1))
  $('startForm').onsubmit = (e) => {
    e.preventDefault()
    modal.close()
    startNew(Number(field.value))
  }
}
$('layout').onclick = askReset
$('reset').onclick = () => (rehearsal ? retryPractice() : askReset())
$('stop').onclick = stop
$('end').onclick = () => (rehearsal ? exitPractice() : post({ type: 'end' }))
$('stages').onclick = () =>
  chooseScene(stage, seed, live?.phase === 'playing', (game, n) => startNew(n, game))
const scores = leaderboard((game, n, entry) => startNew(n, game, entry), watch)
$('leaderboard').hidden = false
$('leaderboard').onclick = () => scores.show(stage, seed)
$('help').onclick = () => guide(false, source?.stage ?? (source ? 'grab' : stage))
$('pause').onclick = () => {
  panel.abort()
  post({ type: paused ? 'resume' : 'pause' })
}
// Pausing is a local practice feature. Wall time still runs.
let autoResume = false
modal.addEventListener('close', () => {
  if (
    autoResume &&
    !clip &&
    (!source || !!rehearsal) &&
    !requestedSeed &&
    live?.phase === 'playing' &&
    !document.hidden
  )
    post({ type: 'resume' })
  autoResume = false
})
new MutationObserver(() => {
  if (modal.open) panel.abort()
  if (modal.open && !paused && live?.phase === 'playing' && !clip) {
    autoResume = true
    post({ type: 'pause' })
  }
}).observe(modal, { attributeFilter: ['open'] })
document.addEventListener('visibilitychange', () => {
  if (document.hidden && live?.phase === 'playing' && !clip) {
    autoResume = false
    post({ type: 'pause' })
  }
})
let scheduled = false
function requestPaint() {
  if (!scheduled && world && !failed && !taking) {
    scheduled = true
    requestAnimationFrame(frame)
  }
}
function redraw() {
  dirty = true
  requestPaint()
}
function changed(a: Frame, b: Frame) {
  if (a.stage !== b.stage || Math.abs(a.mechanism - b.mechanism) > 0.000002 || a.packed !== b.packed)
    return true
  if (
    a.launch &&
    b.launch &&
    (a.launch.mode !== b.launch.mode || (a.launch.mode !== 'ready' && a.tick !== b.tick))
  )
    return true
  if (a.rig && b.rig && a.tick !== b.tick) return true
  if (a.cargo && b.cargo)
    for (let i = 0; i < a.cargo.length; i++)
      if (Math.abs(a.cargo[i] - b.cargo[i]) > 0.000002) return true
  if (
    a.chimes &&
    b.chimes &&
    (a.chimes.retry !== b.chimes.retry ||
      a.chimes.loaded !== b.chimes.loaded ||
      a.chimes.stroke.some(
        (v, i) =>
          Math.abs(v - b.chimes!.stroke[i]) > 0.000002 ||
          Math.abs(a.chimes!.latch[i] - b.chimes!.latch[i]) > 0.001,
      ))
  )
    return true
  if (a.busy || b.busy || a.phase !== b.phase || a.chute !== b.chute) return true
  for (let i = 0; i < a.bodies.length; i++)
    if (Math.abs(a.bodies[i] - b.bodies[i]) > 0.000002) return true
  return false
}
function block(el: HTMLButtonElement | HTMLFieldSetElement, value: boolean) {
  if (el.disabled !== value) el.disabled = value
}
function showProgress(f: Frame) {
  const run = live?.phase === 'playing'
  const notice =
    run && !paused && !clip && f.phase === 'playing'
      ? f.rig
        ? f.rig.caption
        : f.launch
          ? launchCue(f.launch)
          : f.chimes
            ? f.chimes.retry
              ? 'Lift clear · retry gently'
              : f.chimes.loaded
                ? 'Raise the arm'
                : f.packed
                  ? f.packed + ' / 3 lights on'
                  : ''
            : f.winding
              ? f.chute === 'settling'
                ? 'Launching sleigh…'
                : f.chute === 'held'
                  ? 'Open and raise the arm'
                  : f.winding.gripped
                    ? 'Turn with Q · ' + f.packed + ' / 30°'
                    : f.winding.aligned
                      ? 'Center jaws · close at ' + f.winding.z + ' mm'
                      : 'Yaw ' +
                        f.winding.yaw +
                        '° · Pitch ' +
                        f.winding.pitch +
                        '° · Roll ' +
                        f.winding.roll +
                        '°'
              : f.stage === 'star' && f.packed === 1 && !f.busy
                ? 'Star lit · press the bell'
                : f.stage === 'star' && f.packed === 2
                  ? 'Lift clear to launch'
                  : f.stage === 'bowling' && f.packed > 0
                    ? f.packed + ' / 3 pins down'
                    : f.stage === 'train' && f.packed === 2
                      ? 'Both cars in · lift clear'
                      : f.chute === 'settling'
                        ? stage === 'bell'
                          ? 'Bell rung!'
                          : stage === 'sleigh'
                            ? 'Both gifts in · checking…'
                            : stage === 'express'
                              ? 'On board · checking…'
                              : 'In chute · confirming…'
                        : f.chute === 'held'
                          ? stage === 'bell'
                            ? 'Now raise the arm'
                            : stage === 'sleigh'
                              ? 'Release the gift and lift clear'
                              : 'Release the reindeer and lift clear'
                          : f.chute === 'edge'
                            ? 'On the rim · guide the reindeer in'
                            : ''
      : ''
  if ($('chuteNotice').hidden === !!notice) $('chuteNotice').hidden = !notice
  if ($('probe').hidden !== !!notice) $('probe').hidden = !!notice
  text('chuteNotice', notice)
  return notice
}
function present(f: Frame) {
  if (!world || failed) return
  const run = live?.phase === 'playing'
  audio.background((clip ? playing : run && !paused) && !taking)
  const done = tail(live)
  const mode = clip
    ? 'Replay'
    : rehearsal && !paused
      ? done
        ? 'Practice over'
        : 'Practice'
      : paused && !done
        ? 'Paused'
        : done
          ? 'Finished'
          : f.busy
            ? 'Moving'
            : run
              ? 'Live'
              : 'Ready'
  if (previousMode !== mode) {
    previousMode = mode
    text('status', mode)
    iconButton('pause', paused ? 'Play' : 'Pause', paused ? 'Resume' : 'Pause')
    $('stageState').hidden = mode !== 'Paused'
    text('stageState', 'Paused')
  }
  block($('pause'), !run || !!clip)
  block($('stop'), !run || !f.busy)
  block($('end'), !rehearsal && (!run || (!paused && f.chute === 'settling')))
  const notice = showProgress(f)
  const visible = run && !clip && !rehearsal
  if ($('recording').hidden === visible) $('recording').hidden = !visible
  block($('layout'), !!clip || !!rehearsal)
  block($('runs'), !!clip || !!rehearsal)
  block($('stages'), !!clip || !!source)
  block($('leaderboard'), !!clip || !!source)
  block(inputs, waiting || (f.busy && !f.jogging) || paused || done || !!clip)
  block($('runCode'), f.jogging)
  sensorFrame(f, !clip && !paused)
  if (!clip) {
    if (f.launch && f.phase === 'ready') text('hint', 'Hold F to press. Lift with R in the green.')
    else if (!f.busy && f.phase === 'playing' && f.message.startsWith('Motion blocked'))
      text('hint', f.message)
    else if (f.jogging) text('hint', 'Moving ' + f.message + ' · Release to brake')
    else if (run)
      text(
        'hint',
        paused
          ? 'Press play to resume.'
          : notice
            ? notice
            : f.busy
              ? f.message + (f.pending ? ' · ' + f.pending + ' queued' : '')
              : f.lifted && Math.min(...f.force) > 0.03
                ? stage === 'train'
                  ? 'Turn the chimney toward the front.'
                  : stage === 'star'
                    ? 'Line up the collar over the tree pin.'
                    : stage === 'sleigh'
                      ? 'Lift confirmed. Find room in the sleigh.'
                      : stage === 'express'
                        ? 'Lift confirmed. Time your drop over the car.'
                        : stage === 'chimney'
                          ? 'Lift confirmed. Line up with the chimney.'
                          : 'Lift confirmed. Release over the chute.'
                : 'Last motion · ' + f.message,
      )
    if (rehearsal && (done || f.tick === rehearsal.tick))
      text(
        'hint',
        done
          ? f.phase === 'won'
            ? 'Practice complete · ' + f.score + ' pts'
            : 'Practice ended'
          : 'Unranked · move to begin',
      )
    panel.frame(f)
  }
  text('clock', time(Math.ceil((MAX_TICKS - f.tick) / HZ)))
  for (let i = 0; i < 3; i++) text(['tx', 'ty', 'tz'][i], String(Math.round(f.tool[i])))
  text('gap', Math.max(0, f.grip).toFixed(1))
  text('fl', f.force[0].toFixed(1))
  text('fr', f.force[1].toFixed(1))
  if (!taking && (dirty || !lastPainted || changed(f, lastPainted))) {
    world.draw(f, finale)
  }
  lastPainted = f
  dirty = false
  if (todo.has('draw') && !failed) {
    loaded('draw')
    $('startup').hidden = true
    enter()
  }
}
const fileName = (e: Evidence) => 'robo-grab-' + (e.stage ? e.stage + '-' : '') + e.seed + '-' + e.ticks
const exportRun = (e: Evidence) =>
  download(new Blob([JSON.stringify(e)], { type: 'application/json' }), fileName(e) + '.json')
function showOutcome(e: Evidence) {
  const won = e.status === 'won'
  if (won) {
    award(e.score)
    stamp(e)
  }
  if (document.body.classList.contains('expanded')) $('expand').click()
  $('liveControls').hidden = true
  const card = $('outcome')
  card.hidden = false
  const label = won
    ? gameInfo[stage].success
    : e.status === 'timeout'
      ? 'Time’s up'
      : e.status === 'limit'
        ? 'Move limit reached'
        : e.status === 'fault'
          ? 'Simulation stopped'
          : live?.message.startsWith('Foul')
            ? 'Foul · try again'
            : 'Run saved'
  card.innerHTML = `<strong>${label}</strong><h3>${e.score} points</h3>`
  if (won) collect(e)
  const details = document.createElement('details')
  details.innerHTML = `<summary>Run details</summary><p>${(e.ticks / HZ).toFixed(2)}s simulated · ${e.commands.length} commands · ${(e.elapsedMs / 1000).toFixed(1)}s elapsed</p>`
  if (live) details.append(metrics(live))
  if (opponent) {
    const result = document.createElement('p')
    result.className = 'versusResult'
    result.textContent = verdict(e, opponent)
    card.append(result)
  }
  const shareRow = document.createElement('div')
  shareRow.className = 'shareRow'
  shareRow.append(
    button('Download run', () => exportRun(e)),
    button('Copy layout link', () => copyChallenge(e.seed)),
  )
  const next = nextStage(stage)
  const actions = document.createElement('div')
  actions.className = 'shareRow'
  function shortcut(b: HTMLButtonElement, key: string) {
    const cap = document.createElement('kbd')
    cap.setAttribute('aria-hidden', 'true')
    cap.textContent = key
    b.setAttribute('aria-keyshortcuts', key)
    b.append(cap)
    return b
  }
  const retry = shortcut(
    button('Try again', () => init(seed, stage, opponent)),
    'R',
  )
  actions.append(retry, button('New layout', askReset))
  const proceed = won
    ? shortcut(
        button(
          next ? 'Next · ' + gameInfo[next].title : 'See all scenes',
          () => (next ? init(seed, next) : $('stages').click()),
          true,
        ),
        'Enter',
      )
    : retry
  if (won) card.append(proceed)
  const primary = document.createElement('div')
  primary.className = 'shareRow'
  primary.append(
    button('Watch replay', () => watch(e), !won),
    scores.postButton(e) ?? button('Leaderboard', () => scores.show(stage, seed)),
  )
  card.append(actions, primary, shareRow, details)
  proceed.focus({ preventScroll: true })
}
document.addEventListener('keydown', (event) => {
  if (
    clip ||
    source ||
    taking ||
    failed ||
    modal.open ||
    opening.open ||
    $('outcome').hidden ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.isComposing
  )
    return
  const target = event.target as HTMLElement
  if (target.closest('textarea,input,select,[contenteditable]')) return
  const key = event.key.toLowerCase()
  if (key !== 'enter' && key !== 'r') return
  // Respect keyboard focus if the user has tabbed to a different button.
  if (key === 'enter' && target.closest('button,summary,a')) return
  event.preventDefault()
  if (!event.repeat)
    $('outcome')
      .querySelector<HTMLButtonElement>(
        key === 'r' ? '[aria-keyshortcuts="R"]' : '[aria-keyshortcuts="Enter"],[aria-keyshortcuts="R"]',
      )
      ?.click()
})
function watch(e: Evidence) {
  if (taking || source) return
  if (paused || live?.phase !== 'playing') {
    clearReward()
    source = e
    if (modal.open) modal.close()
    $('stageState').hidden = false
    text('stageState', 'Rebuilding replay…')
    post({ type: 'replay', raw: JSON.stringify(e) })
  } else notify('Pause the arena before watching a replay.')
}
function gallery() {
  dialog(
    'My runs',
    '<p>Your last 20 runs on this browser. Watch a past run to check for missed deliveries. You can also open a downloaded run.</p><button id="import">Open run file</button><input type="file" accept=".json,application/json" id="file" hidden>',
  )
  $('import').onclick = () => $('file').click()
  const file = $<HTMLInputElement>('file')
  file.onchange = async () => {
    const item = file.files?.[0]
    if (!item) return
    try {
      if (item.size > REPLAY_BYTES) throw Error('too big')
      watch(parseRecord(await item.text()))
    } catch {
      modal.close()
      notify('Choose a compatible Robo Grab run under 128 KiB.')
    }
  }
  const list = recent(),
    content = $('dialogContent')
  const best = list
    .filter((r) => r.run.status === 'won' && r.run.seed === seed && (r.run.stage ?? 'grab') === stage)
    .sort((a, b) => b.run.score - a.run.score)[0]
  if (best) {
    const note = document.createElement('p')
    note.textContent = 'Best saved score on layout ' + seed + ' · ' + best.run.score + ' pts'
    content.append(note)
  }
  if (!list.length)
    content.insertAdjacentHTML(
      'beforeend',
      '<p>Make a move and choose End &amp; save to record your first take. Wins save automatically.</p>',
    )
  for (const { at, run: e } of list) {
    const row = document.createElement('div')
    row.className = 'run'
    row.innerHTML = `<strong>${gameInfo[e.stage ?? 'grab'].title} · Layout ${e.seed} · ${e.score} pts · ${e.status}</strong><p>${new Date(at).toLocaleString()} · ${(e.ticks / HZ).toFixed(2)}s</p>`
    row.append(
      button('Watch', () => watch(e), true),
      button('Download run', () => exportRun(e)),
    )
    const post = scores.postButton(e)
    if (post) row.append(post)
    content.append(row)
  }
}
$('runs').onclick = gallery
function play(value: boolean) {
  clearReward()
  playing = value
  lastTick = performance.now()
  text('playback', value ? 'Pause' : 'Play')
}
function showClip(frames: Frame[], recovered?: Evidence) {
  if (recovered) source = recovered
  clip = frames
  $('opponent').hidden = true
  sceneHeading(source?.stage ?? 'grab')
  replayDrop = frames.find((f) => f.released)?.tick ?? Infinity
  clipPos = recovered ? Math.max(0, recovered.ticks - 3 * HZ) : 0
  world?.clearMarker()
  panel.measure()
  $('liveControls').hidden = $('outcome').hidden = true
  $('replay').hidden = false
  $('saveRecovered').hidden = !recovered
  text(
    'replayInfo',
    recovered
      ? 'Recovered delivery · Layout ' +
          recovered.seed +
          ' · ' +
          recovered.score +
          ' pts. Original kept.'
      : 'Layout ' + source!.seed + ' · ' + source!.score + ' pts · ' + source!.status,
  )
  $('practice').disabled = source!.ticks === 0
  scrub.max = String(source!.ticks)
  scrub.value = String(clipPos)
  milestones(frames, (t) => {
    if (!taking) {
      play(false)
      clipPos = t
      redraw()
    }
  })
  text('layout', 'Layout ' + source!.seed)
  $('movie').disabled =
    typeof VideoEncoder === 'undefined' &&
    (!canvas.captureStream || typeof MediaRecorder === 'undefined')
  $('cinema').disabled = $('movie').disabled
  play(true)
  redraw()
}
$('saveRecovered').onclick = () => {
  if (source && !$('saveRecovered').hidden) exportRun(source)
}
$('playback').onclick = () => {
  if (clipPos >= source!.ticks) clipPos = 0
  play(!playing)
  redraw()
}
scrub.oninput = () => {
  play(false)
  clipPos = scrub.valueAsNumber
  redraw()
}
// Keep the live world parked. A disposable worker isolates practice from
// the original clock, command queue, local history and score submission.
function retryPractice() {
  if (!rehearsal || !source || waiting) return
  waiting = true
  inputs.disabled = true
  paused = false
  panel.clear()
  motion.reset()
  clearReward()
  arrived = false
  live = undefined
  lastPainted = undefined
  $('stageState').hidden = false
  text('stageState', 'Restoring practice…')
  previousMode = ''
  post({ type: 'practice', raw: JSON.stringify(source), tick: rehearsal.tick })
}
function exitPractice() {
  if (!rehearsal) return
  panel.clear()
  rehearsal.worker.terminate()
  ;({ live, stage, seed, paused, arrived, frames: clip } = rehearsal)
  rehearsal = undefined
  waiting = false
  motion.reset()
  clearReward()
  previousMode = ''
  lastPainted = undefined
  $('liveControls').hidden = true
  $('replay').hidden = false
  $('reset').innerHTML = resetLabel
  text('end', 'End & save')
  text('layout', 'Layout ' + source!.seed)
  $('stageState').hidden = true
  redraw()
}
const resetLabel = $('reset').innerHTML
$('practice').onclick = () => {
  if (!clip || !source || taking || waiting || source.ticks === 0) return
  play(false)
  const tick = Math.max(0, Math.floor(Math.min(clipPos, source.ticks - 1) / STRIDE) * STRIDE)
  const sandbox = createKernel()
  rehearsal = { worker: sandbox, frames: clip, live, stage, seed, paused, arrived, tick }
  sandbox.onmessage = (event: MessageEvent<Reply>) => {
    if (rehearsal?.worker !== sandbox) return
    const reply = event.data
    if (reply.type === 'error') {
      if (!live || reply.fatal) exitPractice()
      waiting = false
      notify(reply.detail)
      redraw()
    } else if (reply.type === 'frame' || reply.type === 'paused') worker.onmessage?.call(sandbox, event)
  }
  sandbox.onerror = () => {
    if (rehearsal?.worker === sandbox) {
      exitPractice()
      notify('Unable to load practice. Replay kept.')
    }
  }
  clip = undefined
  seed = source.seed
  stage = source.stage ?? 'grab'
  $('replay').hidden = true
  $('liveControls').hidden = false
  text('end', 'Back to replay')
  text('reset', 'Retry')
  text('layout', 'Practice · ' + (tick / HZ).toFixed(2) + 's')
  panel.reset()
  retryPractice()
}
$('exitReplay').onclick = () => {
  if (taking) return
  clip = undefined
  source = undefined
  sceneHeading(stage)
  setOpponent(opponent)
  play(false)
  $('replay').hidden = true
  $('outcome').hidden = !tail(live)
  $('liveControls').hidden = tail(live)
  text('layout', 'Layout ' + seed)
  redraw()
}
let encoding: AbortController | undefined
$('movie').onclick = () => saveMovie(false)
$('cinema').onclick = () => saveMovie(true)
async function saveMovie(cinema: boolean) {
  if (!clip || !source || !world) return
  if (taking) {
    encoding?.abort()
    return
  }
  play(false)
  taking = true
  const withSound = audio.enabled()
  encoding = new AbortController()
  const signal = encoding.signal
  const view = world
  const name = fileName(source) + (cinema ? '-film' : '')
  const control = cinema ? 'cinema' : 'movie'
  const other = cinema ? 'movie' : 'cinema'
  $(other).disabled = true
  $('practice').disabled =
    $('exitReplay').disabled =
    $('playback').disabled =
    scrub.disabled =
    $('expand').disabled =
      true
  all('[data-cam], #freeTools button').forEach((b) => (b.disabled = true))
  text(control, 'Cancel export')
  try {
    const { encode } = await import('./ui/export')
    const film = profile(
      source.ticks / HZ,
      typeof VideoEncoder !== 'undefined' && world.backend === 'WebGPU',
      cinema,
    )
    view.exportSize(film)
    const movie = await encode(
      clip,
      film,
      (f) => {
        view.draw(f)
        return canvas
      },
      signal,
      (v) => {
        text(control, 'Cancel export · ' + Math.round(v * 100) + '%')
      },
      { withSound },
    )
    if (!signal.aborted) download(movie, name + (movie.type === 'video/mp4' ? '.mp4' : '.webm'))
  } catch (error) {
    if (!signal.aborted) {
      console.warn(error)
      notify('Video export unavailable. Download the run file instead.')
    }
  } finally {
    taking = false
    encoding = undefined
    view.exportSize()
    $('practice').disabled =
      $('exitReplay').disabled =
      $('playback').disabled =
      scrub.disabled =
      $('expand').disabled =
        false
    all('[data-cam], #freeTools button').forEach((b) => (b.disabled = false))
    $(other).disabled = false
    text(control, cinema ? 'Cinematic film' : 'Save video')
    redraw()
  }
}
function frame(now: number) {
  scheduled = false
  if (failed || taking) return
  if (world && clip && source) {
    if (playing) {
      const from = clipPos
      clipPos = Math.min(source.ticks, clipPos + (Math.max(0, now - lastTick) * HZ) / 1000)
      lastTick = now
      const samples = clip
        .slice(Math.floor(from / 20) + 1, Math.ceil(clipPos / 20) + 1)
        .flatMap((f) => f.sounds ?? [])
        .filter((s) => s.tick > from && s.tick <= clipPos)
      audio.motion(samples)
      if (
        clip
          .slice(Math.floor(from / 20), Math.ceil(clipPos / 20) + 1)
          .some((f) => (f.whistleTick ?? 0) > from && (f.whistleTick ?? 0) <= clipPos)
      )
        audio.play('whistle')
      if (clipPos >= source.ticks) {
        play(false)
        if (source.status === 'won') award(source.score, source.stage ?? 'grab')
      } else if (from < replayDrop && clipPos >= replayDrop) audio.play('arrival')
    }
    const idx = clipPos >= source.ticks ? clip.length - 1 : Math.floor(clipPos / 20)
    const f = idx + 1 < clip.length ? blend(clip[idx], clip[idx + 1], clipPos) : clip[idx]
    if (dirty || lastPainted !== f) {
      scrub.value = String(Math.round(clipPos))
      text('clipTime', (f.tick / HZ).toFixed(2) + ' / ' + (source.ticks / HZ).toFixed(2) + ' s')
      text('clipCommand', f.message)
      present(f)
    }
  } else if (world && live) {
    const visual = paused || live.phase !== 'playing' ? live : motion.sample(now, live)
    if (dirty || lastPainted !== visual) present(visual)
  }
  // Workers, resize, input and camera changes restart the loop on demand.
  // Keep interpolating between packets only while the simulator or a replay runs.
  if (clip ? playing : live?.phase === 'playing' && !paused) requestPaint()
}
worker.onmessage = ({ data }: { data: Reply }) => {
  switch (data.type) {
    case 'frame':
      if (
        live &&
        live.phase === data.frame.phase &&
        !data.frame.busy &&
        data.frame.tick > 0 &&
        lastPainted?.tick === data.frame.tick
      )
        redraw()
      if (
        tail(data.frame) ||
        (live?.jogging && !data.frame.jogging && data.frame.message.startsWith('Motion blocked'))
      )
        panel.clear()
      if (!rehearsal && data.frame.tick > 0 && (!live || live.tick === 0)) firstMove(stage, seed)
      // A slow renderer can miss the entire half-second confirmation.
      // Deliver physical state changes even between animation frames.
      if (!clip && data.frame.chute !== live?.chute && data.frame.phase === 'playing')
        showProgress(data.frame)
      if (!clip && !requestedSeed && live && data.frame.tick > live.tick) {
        if ((data.frame.recordTick ?? 0) > live.tick)
          notify('Record · ' + audio.nextByArm() + (audio.enabled() ? '' : ' (muted)'))
        if ((data.frame.whistleTick ?? 0) > live.tick) audio.play('whistle')
      }
      if (!live) loaded('physics')
      live = data.frame
      if (!clip && !paused && !requestedSeed) audio.motion(live.sounds)
      if (!arrived && live.released && !clip && !requestedSeed) {
        arrived = true
        audio.play('arrival')
      }
      waiting = false
      motion.push(live, performance.now())
      requestPaint()
      break
    case 'record':
      if (!save(data.evidence)) notify('Browser storage unavailable. Download your run before leaving.')
      if (requestedSeed) {
        const n = requestedSeed
        requestedSeed = undefined
        init(n, requestedStage ?? stage, requestedOpponent)
        requestedStage = undefined
        requestedOpponent = undefined
      } else showOutcome(data.evidence)
      break
    case 'clip':
      showClip(data.frames, data.recovered)
      break
    case 'paused':
      paused = data.value
      if (paused) {
        audio.hush()
        panel.clear()
        motion.reset()
      }
      redraw()
      break
    case 'error':
      panel.clear()
      if (data.fatal) {
        fatal(data.detail + ' · Reload to try again.')
        break
      }
      waiting = false
      source = undefined
      $('stageState').hidden = true
      previousMode = ''
      notify(data.detail)
      redraw()
  }
}
worker.onerror = (e) => {
  console.error('Worker failed', e.message?.slice(0, 240), e.lineno, e.colno)
  fatal('Cannot start the physics worker. Reload the arena or open it in a current desktop browser.')
}
async function boot() {
  loaded('app')
  initTeams()
  teamDisplay(stage, seed)
  window.addEventListener('standings-render', redraw)
  window.addEventListener('arcade-clean', redraw)
  window.addEventListener('arcade-music', () => {
    redraw()
  })
  sceneHeading(stage)
  text('layout', 'Layout ' + seed)
  const initial = generation
  scores
    .linked(new URL(location.href), stage, seed)
    .then((entry) => {
      if (entry && generation === initial && !tail(live)) setOpponent(entry)
    })
    .catch(() => {
      if (generation === initial)
        notify('This replay has left the board. You can still play its layout.')
    })
  post({ type: 'init', seed, stage })
  await Promise.all([document.fonts.load('1000 48px Nunito'), document.fonts.load('600 18px DM')])
  loaded('fonts')
  world = await createView(canvas, redraw, $('mini'), fatal, loaded)
  text('backend', world.backend)
  setView(camera)
  requestPaint()
}
boot().catch((err) => {
  console.error(err)
  fatal('Unable to load the arena. Enable WebGPU or WebGL 2 and reload.')
})
window.addEventListener('pagehide', (ev) => {
  if (!ev.persisted) {
    worker.terminate()
    clearReward()
    audio.dispose()
    world?.dispose()
  }
})
