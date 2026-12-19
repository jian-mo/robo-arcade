import { $, dialog, icon, modal, text } from './dom'
import { isMechanism, gameInfo, stages, classic, archive, playable, type Stage } from '../core/stages'
import { story, premise } from '../core/story'
import { dailyLayout } from '../core/challenge'
import type { Evidence } from '../core/protocol'
import { recent } from './storage'
import { stampKey, quiet, setQuiet, musicEnabled, setMusic } from '../core/presentation'
import { medals } from './medals'
import classicLevels from '../assets/classic.webp?url'
import levels from '../assets/levels.webp?url'

function stamps() {
  const records = new Map<Stage, number>()
  try {
    const stored = JSON.parse(localStorage.getItem(stampKey) || '{}')
    for (const id of playable) {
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
  const id = run.stage ?? 'grab'
  best.set(id, Math.max(best.get(id) ?? 0, run.score))
  try {
    localStorage.setItem(stampKey, JSON.stringify(Object.fromEntries(best)))
  } catch {
    /* session only */
  }
}
export function sceneHeading(id: Stage) {
  const info = gameInfo[id]
  text(
    'sceneIndex',
    archive.includes(id)
      ? 'Archive'
      : id === 'chimes'
        ? 'Practice'
        : stages.indexOf(id) + 1 + '/' + stages.length,
  )
  text('gameName', info.title)
  text('objective', info.objective)
  const portrait = document.querySelector<HTMLButtonElement>('[data-cam=portrait]')!
  portrait.textContent = id === 'launch' || id === 'chimes' ? 'Biscuit' : 'Reindeer'
  portrait.title =
    id === 'launch' || id === 'chimes' ? 'Close-up of Biscuit' : 'Close-up of Mochi the reindeer'
  if (isMechanism(id)) {
    portrait.textContent = 'Detail'
    portrait.title = 'Close-up of the mechanism'
  }
  $('missionIcon').replaceChildren(icon(info.icon))
  $('stages').title = info.title + ' · Choose a scene'
  document.title = info.title + ' · Robo Arcade · Christmas 2026'
}
export function chooseScene(
  current: Stage,
  seed: number,
  started: boolean,
  start: (stage: Stage, layout: number) => void,
) {
  const best = stamps()
  let archived = archive.includes(current)
  dialog(
    'Santa’s workshop',
    `<div id="scenePicker">
  <div class="chapter"><section><h3 id="collectionTitle"></h3><p id="collectionText"></p></section>
  <strong id="stampTotal"></strong></div>
  <div class="sceneTools"><div class="sceneActions" role="group" aria-label="Scene collection"><button id="campaignTab">Campaign</button><button id="archiveTab">Archive</button></div>
  <div class="sceneActions"><button id="regular" aria-pressed="${seed !== dailyLayout()}">Layout ${seed === dailyLayout() ? 1 : seed}</button><button id="dailyScene" aria-pressed="${seed === dailyLayout()}">Today’s challenge</button></div></div>
  <div id="sceneList"></div>
  <button type="button" id="extraScene"></button>
  <label class="quietChoice"><input type="checkbox" id="musicEnabled" ${musicEnabled ? 'checked' : ''}> Music <small>Choose a track in the jukebox</small></label>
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
  function play(id: Stage) {
    modal.close()
    start(id, layout)
  }
  $('regular').onclick = () => chooseLayout(false)
  $('dailyScene').onclick = () => chooseLayout(true)
  function showCollection(showArchive: boolean) {
    archived = showArchive
    const list = archived ? classic : stages
    $('campaignTab').setAttribute('aria-pressed', String(!archived))
    $('archiveTab').setAttribute('aria-pressed', String(archived))
    text('collectionTitle', archived ? 'The original Christmas collection' : 'Who gets the sleigh keys?')
    text(
      'collectionText',
      archived
        ? 'Play the original ten scenes or try Santa’s Sleigh, the first version of level nine. Archive scores stay separate from the current team race.'
        : premise,
    )
    $('stampTotal').innerHTML =
      list.filter((id) => best.has(id)).length + ' / ' + list.length + '<small>Cleared</small>'
    const extra = archived ? 'sleigh' : 'chimes'
    $('extraScene').dataset.stage = extra
    text('extraScene', (archived ? 'Bonus · ' : 'Practice · ') + gameInfo[extra].title)
    $('extraScene').onclick = () => play(extra)
    $('sceneList').replaceChildren()
    list.forEach((id, i) => {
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
      image.style.backgroundImage = 'url("' + (archived ? classicLevels : levels) + '")'
      image.style.backgroundPosition = (i % 5) * 25 + '% ' + Math.floor(i / 5) * 100 + '%'
      if (score) b.querySelector('.art')!.append(icon('Check'))
      b.onclick = () => play(id)
      $('sceneList').append(b)
    })
  }
  $('campaignTab').onclick = () => showCollection(false)
  $('archiveTab').onclick = () => showCollection(true)
  showCollection(archived)
}
