import {
  createElement,
  Bot,
  UserRound,
  Copy,
  Flag,
  Trash2,
  Medal,
  Share2,
  MoveHorizontal,
  Activity,
  PictureInPicture2,
  Disc3,
  VolumeX,
  Volume2,
  History,
  BookOpen,
  Snowflake,
  Gift,
  Timer,
  Pause,
  Play,
  Maximize,
  Minimize,
  ScanLine,
  Move3d,
  SlidersHorizontal,
  CodeXml,
  ArrowUp,
  ArrowLeft,
  ArrowRight,
  ArrowDown,
  Crosshair,
  ChevronsUp,
  ChevronsDown,
  RotateCcw,
  RotateCw,
  ChevronDown,
  ArrowUpRight,
  UnfoldHorizontal,
  FoldHorizontal,
  RefreshCw,
  Octagon,
  Gamepad2,
  X,
  Video,
  Plus,
  Minus,
  Trophy,
  Map as MapIcon,
  BellRing,
  CandyCane,
  House,
  TrainFront,
  KeyRound,
  PackageCheck,
  Check,
} from 'lucide'
export const icons = {
  Bot,
  UserRound,
  Copy,
  Flag,
  Trash2,
  Medal,
  Share2,
  Trophy,
  MapIcon,
  BellRing,
  CandyCane,
  House,
  TrainFront,
  KeyRound,
  PackageCheck,
  Check,
  MoveHorizontal,
  Activity,
  PictureInPicture2,
  Disc3,
  VolumeX,
  Volume2,
  History,
  BookOpen,
  Snowflake,
  Gift,
  Timer,
  Pause,
  Play,
  Maximize,
  Minimize,
  ScanLine,
  Move3d,
  SlidersHorizontal,
  CodeXml,
  ArrowUp,
  ArrowLeft,
  ArrowRight,
  ArrowDown,
  Crosshair,
  ChevronsUp,
  ChevronsDown,
  RotateCcw,
  RotateCw,
  ChevronDown,
  ArrowUpRight,
  UnfoldHorizontal,
  FoldHorizontal,
  RefreshCw,
  Octagon,
  Gamepad2,
  X,
  Video,
  Plus,
  Minus,
}
export const $ = <T extends HTMLElement = HTMLButtonElement>(id: string) =>
  document.getElementById(id) as T
export const all = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>(selector))
export const text = (id: string, value: string) => {
  if ($(id).textContent !== value) $(id).textContent = value
}
export function icon(name: keyof typeof icons) {
  const node = createElement(icons[name])
  node.setAttribute('aria-hidden', 'true')
  return node
}
export function iconButton(id: string, name: keyof typeof icons, label: string) {
  const b = $(id)
  b.replaceChildren(icon(name))
  b.title = label
  b.setAttribute('aria-label', label)
}
export function select(selector: string, button: HTMLElement) {
  all(selector).forEach((b) => b.setAttribute('aria-pressed', String(b === button)))
}
export function button(label: string, action: () => void, primary = false) {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = label
  b.onclick = action
  if (primary) b.className = 'primary'
  return b
}
let toastTimer = 0
export function notify(message: string) {
  text('alert', message)
  $('alert').hidden = false
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => ($('alert').hidden = true), 4500)
}
export function download(blob: Blob, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
export const modal = $<HTMLDialogElement>('modal')
export function dialog(title: string, html: string) {
  text('dialogTitle', title)
  $('dialogContent').innerHTML = html
  if (!modal.open) modal.showModal()
  $('dialogContent').parentElement!.scrollTop = 0
}
export function initIcons() {
  all('[data-icon]').forEach((i) => i.replaceWith(icon(i.dataset.icon as keyof typeof icons)))
  $('dismiss').onclick = () => modal.close()
}
export const time = (seconds: number) =>
  [Math.floor(seconds / 60), Math.floor(seconds % 60)].map((n) => String(n).padStart(2, '0')).join(':')
