import { honor } from '../core/story'
import { $, button, dialog, icon, modal, text } from './dom'
import { HZ, ORIGINAL_RULES, type Evidence } from '../core/protocol'
import { gameInfo, stages, archive, playable, type Stage } from '../core/stages'
import { dailyLayout } from '../core/challenge'
import {
  challengeRival,
  nickname,
  perPilot,
  pilots,
  rankOf,
  validId,
  type Entry,
  type Pilot,
  type Published,
  type Scores,
} from '../core/leaderboard'
import { house, houseRun, type Rival } from '../core/workshop-bot'
import {
  getBoard,
  getReplay,
  lastNickname,
  lastPilot,
  mine,
  online,
  postScore,
  publicGame,
  removeScore,
} from './scores'

const message = (e: unknown) => (e instanceof Error ? e.message : 'Could not load scores.')
const seconds = (ticks: number) => (ticks / HZ).toFixed(2) + ' s'
const number = (n: number) => String(n).padStart(2, '0')
const stageName = (s: Stage) =>
  (archive.includes(s) ? 'Archive' : s === 'chimes' ? 'Practice' : number(stages.indexOf(s) + 1)) +
  ' · ' +
  gameInfo[s].title
function node<K extends keyof HTMLElementTagNameMap>(tag: K, content: string, cls = '') {
  const el = document.createElement(tag)
  el.textContent = content
  if (cls) el.className = cls
  return el
}
function action(title: string, which: Parameters<typeof icon>[0], onClick: () => void) {
  const b = button('', onClick)
  b.title = title
  b.setAttribute('aria-label', title)
  b.append(icon(which))
  return b
}
export function leaderboard(
  play: (game: Stage, layout: number, opponent?: Rival) => void,
  watch: (e: Evidence) => void,
) {
  function enter(stage: Stage, seed: number, entry?: Rival) {
    modal.close()
    play(stage, seed, entry)
  }
  function submit(run: Evidence) {
    const stage = run.stage ?? 'grab'
    if (!online || run.schema === ORIGINAL_RULES || run.status !== 'won') return
    dialog(
      'Post your score',
      `<form id="scoreForm">
      <div class="scoreTicket"><span>${gameInfo[stage].title} · Layout ${run.seed}</span><b>${run.score} pts</b></div>
      <label for="nickname">Public nickname</label>
      <input id="nickname" required maxlength="36" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Choose an arcade name" aria-describedby="nameTip">
      <p class="fine" id="nameTip">Use 2–18 letters, numbers, spaces, underscores or hyphens. Skip your real name.</p>
      <fieldset id="role"><legend>Who drove the arm?</legend>
      ${pilots.map((pilot, i) => `<label><input type="radio" name="pilot" value="${pilot}" ${lastPilot() === pilot ? 'checked' : ''}><span><b>${pilot}</b> ${['I played through the controls.', 'An AI agent operated the controls.', 'Scripts, teams or mixed control.'][i]}</span></label>`).join('')}
      </fieldset>
      <p class="fine">Posting makes your nickname, category, score and robot replay public. Your best score here replaces your previous entry in this category. Remove it from this browser while you have its local data.</p>
      <p role="status" id="scoreStatus" hidden></p>
      <div class="postActions"><button type="submit" id="publish" class="primary">Publish score &amp; replay</button><button type="button" id="skip">Keep private</button></div></form>`,
    )
    const input = $<HTMLInputElement>('nickname')
    input.value = lastNickname()
    $('skip').onclick = () => modal.close()
    const form = $<HTMLFormElement>('scoreForm')
    form.onsubmit = async (ev) => {
      ev.preventDefault()
      if ($('publish').disabled) return
      const name = nickname(input.value)
      const feedback = $('scoreStatus')
      feedback.hidden = false
      if (!name) {
        feedback.textContent =
          'Choose a different nickname. Use 2–18 characters and avoid official names.'
        input.focus()
        return
      }
      const pilot = new FormData(form).get('pilot') as Pilot
      const send = $('publish')
      send.disabled = $('skip').disabled = true
      input.disabled = true
      $<HTMLFieldSetElement>('role').disabled = true
      feedback.textContent = 'Checking your replay in MuJoCo…'
      try {
        const result = await postScore(run, name, pilot)
        if (form.isConnected && modal.open) show(stage, run.seed, result)
      } catch (e) {
        if (!form.isConnected) return
        feedback.textContent = message(e)
        send.disabled =
          $('skip').disabled =
          input.disabled =
          $<HTMLFieldSetElement>('role').disabled =
            false
      }
    }
  }
  function postButton(run: Evidence) {
    if (!online || run.status !== 'won' || run.schema === ORIGINAL_RULES) return
    const post = button('Post score', () => submit(run))
    post.prepend(icon('Trophy'))
    return post
  }
  function show(stage: Stage, seed: number, posted?: Published) {
    dialog(
      'Leaderboard',
      `<section id="board">
      <div id="boardControls">
        <select id="gamePick" aria-label="Leaderboard scene">${playable.map((s) => `<option value="${s}" ${stage === s ? 'selected' : ''}>${stageName(s)}</option>`).join('')}</select>
        <select id="layoutPick" aria-label="Leaderboard layout">${[...new Set([seed, 1, dailyLayout()])].map((n) => `<option value="${n}">${n === dailyLayout() ? 'Today · ' : ''}Layout ${n}</option>`).join('')}</select>
      </div>
      <div id="boardNotice" role="status" hidden></div>
      <div id="scoreList"></div><section class="house" id="botCard" hidden></section>
      <details id="fairPlay"><summary>How the leaderboard works</summary>
      <p>Each scene and layout has its own top ${perPilot} for each category. Higher points win. Equal scores go to the faster simulated run. Equal times share a rank. Exact copies of the same command sequence count once.</p>
      <p>The server runs the moves again in MuJoCo to check the score. Names and Human, AI and Open labels are self-reported. Pauses, prior attempts, real thinking time and the operator’s identity are unverified.</p>
      <p>Choose Open for code or mixed play. The workshop bot is a fixed program for layout 1. No official Skydive run has been recorded here.</p>
      <p>Play a round, then choose Post score. Publishing is optional. You can also post a saved win from My runs. The top ${perPilot} scores per category keep their replay links. A better run can replace one. Anyone can copy public replays.</p>
      </details></section>`,
    )
    const container = $('scoreList')
    const notice = $('boardNotice')
    const current = () => container.isConnected && modal.open
    const say = (s: string) => {
      notice.hidden = false
      notice.textContent = s
      notice.scrollIntoView({ block: 'nearest' })
    }
    $<HTMLSelectElement>('gamePick').onchange = () =>
      show($<HTMLSelectElement>('gamePick').value as Stage, seed)
    $<HTMLSelectElement>('layoutPick').onchange = () =>
      show(stage, Number($<HTMLSelectElement>('layoutPick').value))
    async function share(e: Entry) {
      const link = challengeRival(new URL(location.href), e)
      try {
        await navigator.clipboard.writeText(link)
        say('Challenge link copied. Anyone with the link can play this layout.')
      } catch {
        say('Copy the challenge link')
        const input = node('input', '')
        input.value = link
        input.readOnly = true
        notice.append(input)
        input.select()
      }
    }
    function remove(e: Entry) {
      dialog(
        'Remove your run?',
        `<p>Remove this public score and replay link? Your saved run on this device will stay in My runs.</p><p id="eraseStatus" role="status"></p>`,
      )
      const erase = button(
        'Remove score & replay',
        async () => {
          erase.disabled = true
          try {
            await removeScore(e)
            if (erase.isConnected && modal.open) show(stage, seed)
          } catch (error) {
            if (erase.isConnected) {
              text('eraseStatus', message(error))
              erase.disabled = false
            }
          }
        },
        true,
      )
      $('dialogContent').append(
        erase,
        button('Cancel', () => show(stage, seed)),
      )
    }
    async function replay(e: Entry) {
      try {
        say('Opening replay…')
        const result = await getReplay(stage, seed, e.id)
        if (current()) watch(result.run)
      } catch (err) {
        if (current()) say(message(err))
      }
    }
    function render({ entries }: Scores) {
      const duels = node('div', '', 'duels')
      const tops = pilots.slice(0, 2).map((p) => entries.find((e) => e.pilot === p))
      for (const [i, e] of tops.entries()) {
        if (i === 1) duels.append(node('span', 'vs'))
        const team = node('div', '')
        const title = node('span', i ? 'AI' : 'Human')
        title.prepend(icon(i ? 'Bot' : 'UserRound'))
        team.append(
          title,
          node('strong', e ? e.score + ' pts' : '—'),
          node('small', e ? e.nickname : 'Open spot'),
        )
        duels.append(team)
      }
      const caption = node(
        'p',
        'These are the scene leaders. The flip board adds up each side’s top 20 per scene across all ten scenes on this layout. Teams are self-declared. Open runs are separate.',
        'fine',
      )
      const tabs = node('div', '', 'sceneActions')
      tabs.setAttribute('aria-label', 'Show entries by category')
      const list = node('div', '', 'scores')
      function populate(pilot: Pilot | 'All') {
        tabs
          .querySelectorAll('button')
          .forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === pilot)))
        const filtered = entries.filter((e) => pilot === 'All' || e.pilot === pilot)
        list.replaceChildren()
        if (!filtered.length) {
          const empty = node('div', '', 'noScores')
          empty.append(
            node('strong', 'Take the first spot'),
            node('p', 'Clear ' + gameInfo[stage].title + ' and post your score here.'),
          )
          empty.append(button('Play this layout', () => enter(stage, seed), true))
          list.append(empty)
        }
        for (const e of filtered) {
          const row = node('div', '', 'boardRow')
          if (e.id === posted?.entry.id) row.classList.add('highlight')
          const name = node('div', '', 'player')
          const details = node('details', '')
          const expand = node('summary', e.nickname)
          const [symbol, award] = honor(e.stage, e.score, e.ticks)
          expand.title = award + ' · See run details'
          expand.append(' ' + symbol)
          details.append(
            expand,
            node('small', award),
            node(
              'p',
              'Tool travel ' +
                e.travel +
                ' mm · Peak finger load ' +
                e.peak.toFixed(1) +
                ' N · ' +
                (e.error === null
                  ? 'No completed coordinate moves'
                  : 'Mean endpoint error ' + e.error.toFixed(1) + ' mm'),
            ),
          )
          name.append(
            details,
            node('small', e.pilot + ' · ' + seconds(e.ticks) + (mine(e) ? ' · Yours' : '')),
          )
          const ops = node('div', '', 'boardActions')
          ops.append(
            action('Watch ' + e.nickname, 'Play', () => replay(e)),
            action('Challenge ' + e.nickname, 'Flag', () => enter(stage, seed, e)),
            action('Copy challenge for ' + e.nickname, 'Share2', () => share(e)),
          )
          if (mine(e)) ops.append(action('Remove ' + e.nickname, 'Trash2', () => remove(e)))
          row.append(
            node('b', '#' + rankOf(entries, e), 'rank'),
            name,
            node('strong', e.score + ' pts'),
            ops,
          )
          list.append(row)
        }
      }
      for (const pilot of ['All', ...pilots] as const) tabs.append(button(pilot, () => populate(pilot)))
      container.replaceChildren(duels, caption, tabs, list)
      populate(posted?.entry.pilot ?? 'All')
      if (posted) {
        say(
          'Posted · #' +
            rankOf(entries, posted.entry) +
            ' in ' +
            posted.entry.pilot +
            ' · ' +
            posted.entry.score +
            ' pts',
        )
        notice.append(button('Copy challenge', () => share(posted.entry)))
      }
    }
    if (seed === 1) {
      const bot = $('botCard')
      bot.hidden = false
      const opponent = house(stage)
      const copy = node('div', '')
      copy.append(
        node('strong', 'Workshop bot · ' + opponent.score + ' pts'),
        node('small', 'Practice against a fixed program that knows this layout.'),
      )
      bot.append(
        copy,
        button('Watch bot', () => watch(houseRun(stage))),
        button('Beat the bot', () => enter(stage, 1, opponent), true),
      )
    }
    if (!online) {
      container.append(
        node(
          'p',
          'Offline practice. You can play every scene and watch the workshop bot here. Public scores are available online.',
        ),
      )
      const link = node('a', 'Open online game')
      link.href = publicGame(stage, seed)
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      container.append(link)
    } else if (posted) render(posted)
    else {
      container.textContent = 'Checking scores…'
      getBoard(stage, seed)
        .then((result) => {
          if (current()) render(result)
        })
        .catch((err) => {
          if (current()) {
            container.replaceChildren(
              node('p', message(err)),
              button('Retry', () => show(stage, seed)),
            )
          }
        })
    }
  }
  async function linked(url: URL, stage: Stage, seed: number) {
    const id = url.searchParams.get('rival')
    if (id === 'house' && seed === 1) return house(stage)
    if (!validId(id) || !online) return
    const result = await getReplay(stage, seed, id)
    return result.entry
  }
  return { show, submit, postButton, linked }
}
