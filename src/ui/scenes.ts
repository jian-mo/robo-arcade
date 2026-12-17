import { $, dialog, icon, modal, text } from './dom'
import { gameInfo, stages, type Stage } from '../core/stages'
import { story } from '../core/story'
import { dailyLayout } from '../core/challenge'
import type { Evidence } from '../core/protocol'
import { recent } from './storage'
import { quiet, setQuiet, musicEnabled, setMusic } from '../core/presentation'
import { medals } from './medals'
import levels from '../assets/levels.webp?url'

const stampKey = 'robo.stamps.1'
function stamps() {
  const records = new Map<Stage, number>()
  try {
    const stored = JSON.parse(localStorage.getItem(stampKey) || '{}')
    for (const id of stages) {
      const n = stored?.[id]
      if (Number.isInteger(n) && n > 0 && n <= 1000) records.set(id, n)
    }
  } catch {
    /* A local stamp collection is optional. */
  }
  for (const { run } of recent()) {
    if (run.status === 'won') {
      const id = run.stage ?? 'grab'
      records.set(id, Math.max(run.score, records.get(id) ?? 0))
    }
  }
  return records
}
export function stamp(run: Evidence) {
  if (run.status !== 'won') return
  const best = stamps()
  try {
    localStorage.setItem(stampKey, JSON.stringify(Object.fromEntries(best)))
  } catch {
    /* session only */
  }
}
export function sceneHeading(id: Stage) {
  const info = gameInfo[id]
  text('sceneIndex', stages.indexOf(id) + 1 + '/' + stages.length)
  text('gameName', info.title)
  text('objective', info.objective)
  $('missionIcon').replaceChildren(icon(info.icon))
  $('stages').title = info.title + ' · Choose a scene'
  document.title = info.title + ' · Robo Arcade · Christmas 2027'
}
export function chooseScene(
  current: Stage,
  seed: number,
  started: boolean,
  start: (stage: Stage, layout: number) => void,
) {
  const best = stamps()
  dialog(
    'Santa’s workshop',
    `<div id="scenePicker">
  <div class="chapter"><section><h3>Save Christmas for the humans.</h3><p>Christmas Eve. One lost reindeer. Ten challenges before the last sleigh leaves.</p></section>
  <strong id="stampTotal">${best.size} / ${stages.length}<small>Cleared</small></strong></div>
  <div class="sceneActions"><button id="regular" aria-pressed="${seed !== dailyLayout()}">Layout ${seed === dailyLayout() ? 1 : seed}</button><button id="dailyScene" aria-pressed="${seed === dailyLayout()}">Today’s challenge</button></div>
  <div id="sceneList"></div>
  <label class="quietChoice"><input type="checkbox" id="musicEnabled" ${musicEnabled ? 'checked' : ''}> Workshop jazz <small>Background music in play, replays and videos</small></label>
  <label class="quietChoice"><input type="checkbox" id="quietView" ${quiet ? 'checked' : ''}> Clean view <small>Hide shop scenery and felt patterns</small></label>
  ${medals()}
  <p class="stageNote">${started ? 'Choosing a scene ends and saves the current run.' : 'Any scene is open. Progress is saved on this device.'}</p>
  <div class="ideas"><a target="_blank" rel="noopener noreferrer" href="https://github.com/jian-mo/robo-arcade/issues/new?template=scene.yml">Pitch a scene</a><a target="_blank" rel="noopener noreferrer" href="https://github.com/jian-mo/robo-arcade/issues?q=is%3Aissue+is%3Aopen+label%3Ascene+sort%3Areactions-%2B1-desc">Vote on ideas</a><a target="_blank" rel="noopener noreferrer" href="https://github.com/jian-mo/robo-arcade">GitHub</a></div></div>`,
  )
  const music = $('musicEnabled') as HTMLInputElement
  music.onchange = () => setMusic(music.checked)
  const clean = $('quietView') as HTMLInputElement
  clean.onchange = () => {
    setQuiet(clean.checked)
    modal.close()
  }
  let layout = seed
  const chooseLayout = (daily: boolean) => {
    layout = daily ? dailyLayout() : seed === dailyLayout() ? 1 : seed
    $('regular').setAttribute('aria-pressed', String(!daily))
    $('dailyScene').setAttribute('aria-pressed', String(daily))
  }
  $('regular').onclick = () => chooseLayout(false)
  $('dailyScene').onclick = () => chooseLayout(true)
  stages.forEach((id, i) => {
    const item = gameInfo[id],
      score = best.get(id)
    const b = document.createElement('button')
    b.dataset.stage = id
    b.title = story[id]
    b.type = 'button'
    b.style.setProperty('--paint', item.color)
    if (current === id) b.setAttribute('aria-current', 'step')
    b.innerHTML = `<div class="art"><small>${String(i + 1).padStart(2, '0')}</small></div><span class="sceneLabel"><small>${item.level} ${score ? ' · ' + score + ' pts' : ''}</small><strong>${item.title}</strong><span>${story[id]}</span></span>`
    const image = b.querySelector<HTMLElement>('.art')!
    image.style.backgroundImage = 'url("' + levels + '")'
    image.style.backgroundPosition = (i % 5) * 25 + '% ' + Math.floor(i / 5) * 100 + '%'
    if (score) b.querySelector('.art')!.append(icon('Check'))
    b.onclick = () => {
      modal.close()
      start(id, layout)
    }
    $('sceneList').append(b)
  })
}
