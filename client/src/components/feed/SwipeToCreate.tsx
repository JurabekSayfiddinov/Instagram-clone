"use client"

import { useRef, type ReactNode, type TouchEvent } from "react"
import { useRouter } from "next/navigation"

export default function SwipeToCreate({ children }: { children: ReactNode }) {
  const start = useRef<{ x: number; y: number } | null>(null)
  const router = useRouter()

  const handleStart = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0]
    const target = event.target
    const excluded = target instanceof Element && target.closest("button, a, input, textarea, dialog, [data-no-swipe]")
    start.current = event.touches.length === 1 && !excluded && window.innerWidth < 768 && touch.clientX > 18
      ? { x: touch.clientX, y: touch.clientY }
      : null
  }

  const handleEnd = (event: TouchEvent<HTMLDivElement>) => {
    const origin = start.current
    start.current = null
    if (!origin || event.touches.length) return
    const touch = event.changedTouches[0]
    const horizontal = touch.clientX - origin.x
    const vertical = Math.abs(touch.clientY - origin.y)
    if (horizontal > 75 && horizontal > vertical * 1.5) router.push("/create?mode=story")
  }

  return <div className="touch-pan-y" onTouchStart={handleStart} onTouchEnd={handleEnd} onTouchCancel={() => { start.current = null }}>{children}</div>
}
