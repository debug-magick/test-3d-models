import { useEffect, useRef, useState, type TouchEvent } from 'react'
import { MathUtils } from 'three'

export const ZOOM_MIN = 0.55
export const ZOOM_MAX = 1.8
const WHEEL_LINE_HEIGHT = 16
const MAX_WHEEL_DELTA = 180
const WHEEL_ZOOM_SENSITIVITY = 0.0014

export function usePreviewZoom() {
  const [zoom, setZoom] = useState(1)
  const viewport = useRef<HTMLElement>(null)
  const pinchStart = useRef<{ distance: number; zoom: number } | null>(null)

  useEffect(() => {
    const element = viewport.current
    if (!element) {
      return
    }

    const onWheel = (event: WheelEvent) => {
      if (!(event.target instanceof HTMLCanvasElement)) {
        return
      }
      event.preventDefault()

      let delta = event.deltaY
      if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
        delta *= WHEEL_LINE_HEIGHT
      }
      if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
        delta *= element.clientHeight
      }

      const clampedDelta = MathUtils.clamp(delta, -MAX_WHEEL_DELTA, MAX_WHEEL_DELTA)
      setZoom((previous) => MathUtils.clamp(previous * Math.exp(-clampedDelta * WHEEL_ZOOM_SENSITIVITY), ZOOM_MIN, ZOOM_MAX))
    }

    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [])

  function onTouchStart(event: TouchEvent<HTMLElement>) {
    if (event.touches.length !== 2) {
      return
    }
    const first = event.touches[0]
    const second = event.touches[1]
    pinchStart.current = { distance: Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY), zoom }
  }

  function onTouchMove(event: TouchEvent<HTMLElement>) {
    if (event.touches.length !== 2 || !pinchStart.current) {
      return
    }
    const first = event.touches[0]
    const second = event.touches[1]
    const distance = Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY)
    const nextZoom = (pinchStart.current.zoom * distance) / Math.max(1, pinchStart.current.distance)
    setZoom(MathUtils.clamp(nextZoom, ZOOM_MIN, ZOOM_MAX))
  }

  function onTouchEnd() {
    pinchStart.current = null
  }

  return { zoom, setZoom, viewport, onTouchStart, onTouchMove, onTouchEnd }
}
