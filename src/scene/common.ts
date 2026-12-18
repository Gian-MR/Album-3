import type { Album } from '../album/model'
import type { RefObject } from 'react'
export const WIDTH = 3.6,
  HEIGHT = 4.4
export type View = { zoom: number; panX: number; panY: number; tiltX: number; tiltY: number }
export const rest: View = { zoom: 0.8, panX: 0, panY: 0, tiltX: 0, tiltY: 0 }
export type Motion = { from: number; to: number; swipe?: { progress: number; speed: number } }
export type TurnPreview = Motion & { progress: RefObject<number> }
export type SceneProps = {
  garden: boolean
  gardenSettled: boolean
  onNightChange: (night: boolean) => void
  onGardenSettled: (visible: boolean) => void
  animalMode: boolean
  album: Album
  index: number
  intro: boolean
  paused: boolean
  single: boolean
  reduce: boolean
  move: Motion | null
  previewTurn: TurnPreview | null
  pinch: RefObject<View> | null
  onFinish: () => void
  view: View
  pull: RefObject<number>
  pullSide: RefObject<number>
  highlight?: string
  onHit: (id: string) => void
  onReady: () => void
}
