import { createContext, useContext } from 'react'
import { useFrame, type RenderCallback } from '@react-three/fiber'

// A hidden Three group still receives frame callbacks. Keep its state mounted
// for the return transition, but skip animation while the garden covers it.
export const AlbumPaused = createContext(false)
export function useAlbumFrame(callback: RenderCallback, priority = 0) {
  const paused = useContext(AlbumPaused)
  useFrame((state, dt, frame) => {
    if (!paused) callback(state, dt, frame)
  }, priority)
}
