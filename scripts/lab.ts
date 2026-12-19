import { createLab, type Trial } from '../src/lab.ts'
const n = Number(process.argv[2] ?? 6)
if (!Number.isInteger(n) || n < 1 || n > 250) throw Error('Supply 1 to 250 layouts')
const seeds = Array.from({ length: n }, (_, i) => (i === 0 ? 1 : 1 + ((i * 7919) % 999998)))
const lab = await createLab()
function launch(trial: Trial, height: number) {
  trial.act('MOVE -65 20 ' + height + '\nMOVE -65 20 163\nWAIT 4600')
}
const rows = await lab.compare('launch', seeds, {
  fixed: (t) => launch(t, 68),
  gauge: (t) => {
    const [min, max] = t.read().gauge!.band
    launch(t, Math.round(110 - 500 * (min + max)))
  },
})
console.log(
  JSON.stringify(
    {
      stage: 'launch',
      observations: 'numeric gauge, no vision',
      layouts: n,
      results: ['fixed', 'gauge'].map((name) => {
        const subset = rows.filter((x) => x.name === name)
        return {
          name,
          wins: subset.filter((x) => x.status === 'won').length,
          points: subset.reduce((total, r) => total + r.score, 0),
        }
      }),
      rows,
    },
    null,
    2,
  ),
)
