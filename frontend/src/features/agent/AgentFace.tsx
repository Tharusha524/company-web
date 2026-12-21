import { useEffect, useRef } from 'react'
import { FaceScene } from './face/FaceScene'
import type { AnimationQuality, AssistantState } from './types'

/** Lighter drawing on phones, small computers and for people who asked for less motion. */
function chooseQuality(): AnimationQuality {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const small = window.innerWidth < 768
  const weak = (navigator.hardwareConcurrency ?? 4) <= 4
  return reduced || small || weak ? 'low' : 'medium'
}

/** The JARVIS 3D face. React only passes the state; the scene draws itself. */
export function AgentFace({
  state,
  readAudioLevel,
  onReady,
  onFailure,
  failed,
}: {
  failed: boolean
  state: AssistantState
  readAudioLevel: () => number
  onReady: () => void
  onFailure: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const scene = useRef<FaceScene | null>(null)
  const latest = useRef({ readAudioLevel, onReady, onFailure })

  useEffect(() => {
    latest.current = { readAudioLevel, onReady, onFailure }
  })

  useEffect(() => {
    if (!box.current || failed) return
    try {
      const created = new FaceScene(box.current, {
        quality: chooseQuality(),
        readAudioLevel: () => latest.current.readAudioLevel(),
        onFirstFrame: () => latest.current.onReady(),
      })
      scene.current = created
      return () => {
        created.dispose()
        scene.current = null
      }
    } catch {
      // No WebGL (old device or graphics switched off): the page works without the face.
      latest.current.onFailure()
    }
  }, [failed])

  useEffect(() => {
    scene.current?.setState(state)
  }, [state])

  if (failed) {
    return (
      <div aria-hidden="true" className="grid size-full place-items-center">
        <div className="size-40 animate-pulse rounded-full bg-[radial-gradient(circle,rgba(56,200,255,0.55),rgba(31,182,255,0.12)_55%,transparent_70%)]" />
      </div>
    )
  }
  return <div ref={box} aria-hidden="true" className="size-full [&>canvas]:block [&>canvas]:size-full" />
}
