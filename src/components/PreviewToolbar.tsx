import type { RotationSpeed } from '../products'
import { ZOOM_MIN, ZOOM_MAX } from '../hooks/usePreviewZoom'
import { Icon } from './Icon'

type PreviewToolbarProps = {
  autoRotate: boolean
  reducedMotion: boolean
  speed: RotationSpeed
  zoom: number
  onToggleRotation: () => void
  onSpeedChange: (speed: RotationSpeed) => void
  onZoomChange: (zoom: number) => void
  onReset: () => void
}

export function PreviewToolbar({
  autoRotate,
  reducedMotion,
  speed,
  zoom,
  onToggleRotation,
  onSpeedChange,
  onZoomChange,
  onReset,
}: PreviewToolbarProps) {
  return (
    <div className="view-toolbar">
      <button
        className={`rotate-button ${autoRotate && !reducedMotion ? 'active' : ''}`}
        aria-pressed={autoRotate && !reducedMotion}
        disabled={reducedMotion}
        onClick={onToggleRotation}
      >
        <Icon name={autoRotate && !reducedMotion ? 'pause' : 'rotate'} size={16} />
        <span>{autoRotate && !reducedMotion ? 'Pause rotation' : 'Auto-rotate'}</span>
      </button>
      <label className="speed-control">
        <span className="sr-only">Rotation speed</span>
        <select aria-label="Rotation speed" value={speed} onChange={(event) => onSpeedChange(event.target.value as RotationSpeed)}>
          <option value="slow">Slow</option>
          <option value="normal">Normal</option>
          <option value="fast">Fast</option>
        </select>
      </label>
      <span className="toolbar-divider" />
      <label className="zoom-control">
        <span>Zoom</span>
        <input
          type="range"
          min={ZOOM_MIN}
          max={ZOOM_MAX}
          step={0.01}
          value={zoom}
          aria-label="Zoom"
          onChange={(event) => onZoomChange(Number(event.target.value))}
        />
        <output>{Math.round(zoom * 100)}%</output>
      </label>
      <button className="reset-button" title="Reset view" aria-label="Reset view" onClick={onReset}>
        <Icon name="reset" size={18} />
      </button>
    </div>
  )
}
