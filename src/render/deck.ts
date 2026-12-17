import { grain } from './finishes'
import { quiet } from '../core/presentation'
import * as T from 'three'
import { texture, random } from './geometry'

function flake(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(r, r)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(0, 0, 0.19, 0, Math.PI * 2)
  ctx.lineWidth = 0.059
  ctx.stroke()
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3)
    ctx.beginPath()
    ctx.moveTo(0, -0.19)
    ctx.lineTo(0, -1)
    for (const sign of [-1, 1]) {
      ctx.moveTo(0, -0.6)
      ctx.lineTo(sign * 0.22, -0.82)
      ctx.moveTo(0, -0.41)
      ctx.lineTo(sign * 0.15, -0.53)
    }
    ctx.stroke()
  }
  ctx.restore()
}
import type { Stage } from '../core/stages'
import { solidDeck } from '../physics/workshop'
function worktop(c: CanvasRenderingContext2D) {
  const wood = grain()
  for (let i = 0; i < 7; i++) {
    const y = i * 162
    c.drawImage(wood, 0, i * 34, 512, 151, 0, y, 1580, 162)
    c.fillStyle = i % 2 ? '#ef91434a' : '#ffbd704c'
    c.fillRect(0, y, 1580, 162)
    c.fillStyle = '#321903b8'
    c.fillRect(0, y, 1580, 3)
    c.fillStyle = '#ffe7b96c'
    c.fillRect(0, y + 3, 1580, 1.6)
  }
  // Brass bench rule recessed into the front plank.
  const brass = c.createLinearGradient(0, 993, 0, 1083)
  ;['#593513', '#ffdda0', '#d2a355', '#e6b963', '#a97738', '#653710'].forEach((s, i) =>
    brass.addColorStop(i / 5, s),
  )
  c.fillStyle = brass
  c.beginPath()
  c.roundRect(68, 993, 1444, 90, 10)
  c.fill()
  c.fillStyle = '#54300f'
  for (let k = -68; k <= 68; k++)
    c.fillRect(790 + 10 * k - 1, 998, k % 10 ? 1.8 : 3, k % 10 === 0 ? 36 : k % 5 === 0 ? 26 : 14)
  for (const x of [95, 1485]) {
    c.beginPath()
    c.arc(x, 1038, 10, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#ffd78a'
    c.fillRect(x - 7, 1037, 14, 2)
    c.fillStyle = '#54300f'
  }
}
function printDeck(c: CanvasRenderingContext2D, stage: Stage) {
  const rng = random(5836)
  c.scale(1.5, 1.5)
  const felt = c.createRadialGradient(686, 530, 24, 686, 530, 902)
  const palette = {
    bell: ['#14746b', '#0b5b53', '#073530'],
    grab: ['#9b2534', '#83172b', '#5b1423'],
    crossing: ['#216957', '#195345', '#0c3536'],
    chimney: ['#415886', '#344673', '#192947'],
    express: ['#294962', '#243650', '#0e2033'],
    search: ['#467c90', '#22546c', '#1d3545'],
    train: ['#2c7460', '#144a43', '#0e3530'],
    bowling: ['#264368', '#132e4a', '#10203a'],
    star: ['#5e387d', '#30234e', '#19183a'],
    sleigh: ['#237065', '#185144', '#0c3336'],
  }[stage]
  felt.addColorStop(0, palette[0])
  felt.addColorStop(0.67, palette[1])
  felt.addColorStop(1, palette[2])
  if (!quiet) {
    worktop(c)
    c.save()
    c.beginPath()
    c.roundRect(92, 115, 1396, 847, 25)
    c.shadowColor = '#281105'
    c.shadowBlur = 10
    c.shadowOffsetY = 6
    c.fillStyle = '#53271c'
    c.fill()
    c.restore()
    c.save()
    c.beginPath()
    c.roundRect(92, 115, 1396, 847, 25)
    c.clip()
  }
  c.fillStyle = felt
  c.fillRect(0, 0, 1580, 1110)
  c.translate(790, 610)
  if (!quiet) {
    // Batch the nap by tint. A separate soft-light blend per fibre would
    // require thousands of reads from this multi-megapixel canvas.
    c.save()
    for (const ink of ['#160d1d17', '#fff5b811', '#230b2015', '#ffecca13']) {
      c.strokeStyle = ink
      for (let batch = 0; batch < 16; batch++) {
        c.beginPath()
        c.lineWidth = 0.46 + rng() * 0.71
        for (let i = 0; i < 620; i++) {
          const x = rng() * 1580 - 790,
            y = rng() * 1110 - 610
          c.moveTo(x, y)
          c.lineTo(x + rng() * 5 - 1, y + rng() * 2.7)
        }
        c.stroke()
      }
    }
    c.restore()
    for (const [edge, length, vertical] of [
      [-790, 1580, false],
      [-610, 1110, true],
    ] as const) {
      const v = c.createLinearGradient(
        vertical ? 0 : edge,
        vertical ? edge : 0,
        vertical ? 0 : edge + length,
        vertical ? edge + length : 0,
      )
      for (const stop of [0, 0.012, 0.039, 0.085]) {
        const alpha = 0.56 * Math.exp(-stop * 57)
        for (const at of [stop, 1 - stop]) v.addColorStop(at, 'rgba(19,6,17,' + alpha + ')')
      }
      c.fillStyle = v
      c.fillRect(-790, -610, 1580, 1110)
    }
    // The faint 25 mm pitch markers remain useful from the overhead camera.
    for (let i = -15; i < 16; i++)
      for (let j = -11; j < 10; j++) {
        c.fillStyle = i % 2 || j % 2 ? '#ffd1b039' : '#ffd2a471'
        c.beginPath()
        c.arc(i * 50, j * 50, i % 2 || j % 2 ? 1.25 : 2.1, 0, 7)
        c.fill()
      }
    c.restore()
    c.translate(790, 610)
    c.save()
    c.strokeStyle = '#ffdba4bd'
    c.lineWidth = 2.4
    c.setLineDash([9, 5])
    c.beginPath()
    c.roundRect(-685, -482, 1370, 820, 14)
    c.stroke()
    c.restore()
    c.strokeStyle = '#ffd292a1'
    flake(c, -623, -418, 34)
    c.textAlign = 'left'
    c.fillStyle = '#fed490ca'
    c.font = '950 27px Nunito'
    c.fillText('NORTH POLE', -573, -410)
  } else {
    c.strokeStyle = '#ffde99'
    c.lineWidth = 2
  }
  c.textAlign = 'center'
  c.font = '800 24px Nunito'
  for (let i = -3; i <= 3; i++) {
    c.fillStyle = quiet ? '#ffedbf' : '#47260f'
    if (quiet) c.fillRect(i * 200 - 1, 404, 2.6, 17)
    c.fillText(String(i * 100), i * 200, quiet ? 449 : 456)
  }
  if (solidDeck(stage)) {
    c.fillStyle = '#ffde99'
    c.font = '1000 36px Nunito'
    if (stage === 'bell') {
      for (const radius of [169, 177]) {
        c.beginPath()
        c.arc(-130, -40, radius, 0, Math.PI * 2)
        c.stroke()
      }
      c.fillText('RING THE BELL', -130, 205)
    } else if (stage === 'express') {
      c.fillText('MIDNIGHT EXPRESS', 366, 291)
    } else if (stage === 'train') {
      c.fillText('POLAR RAILWAY', 372, 333)
      c.fillText('ENGINE SHOP', -310, 333)
    } else if (stage === 'bowling') {
      c.fillText('SNOWBALL ALLEY', 0, 327)
    } else if (stage === 'star') {
      c.fillText('NORTH STAR', 338, 309)
      c.fillText('LAUNCH BELL', -130, 161)
    } else {
      c.fillText('SANTA’S SLEIGH', 400, 315)
      c.fillText('GIFT WRAP', -270, 315)
    }
    return
  }
  c.strokeStyle = '#ffd99a'
  c.lineWidth = 2.7
  c.beginPath()
  c.roundRect(183, -217, 434, 434, 37)
  c.stroke()
  c.fillStyle = '#ffe7ad'
  c.font = '1000 40px Nunito'
  c.fillText(stage === 'chimney' ? 'CHIMNEY' : 'PRIZE DROP', 400, 270)
  for (const dir of [-1, 1]) {
    c.beginPath()
    c.moveTo(400 + dir * 163, 262)
    c.lineTo(400 + dir * 135, 262)
    c.lineTo(400 + dir * 149, 242)
    c.fill()
  }
  // A small registration mark identifies the origin without revealing object pose.
  c.strokeStyle = '#f8c49bb5'
  c.lineWidth = 2
  c.beginPath()
  c.arc(0, 0, 10, 0, 2 * Math.PI)
  c.moveTo(-19, 0)
  c.lineTo(19, 0)
  c.moveTo(0, -19)
  c.lineTo(0, 19)
  c.stroke()
}
/** A tactile, high-roughness felt. One diffuse surface for every camera,
 * with contact shadows and no secondary images of the moving tool. */
export function playFelt(stage: Stage = 'grab') {
  return new T.MeshPhysicalMaterial({
    sheen: 0.16,
    sheenRoughness: 0.86,
    sheenColor: new T.Color('#cfb29d'),
    map: texture(2370, 1665, (c) => printDeck(c, stage)),
    roughness: 0.94,
    metalness: 0,
  })
}
