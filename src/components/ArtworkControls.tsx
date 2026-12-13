import type { ChangeEvent } from 'react'
import type { Artworks } from '../scene/artwork'
import type { PrintableFace } from '../scene/faces'
import { Icon } from './Icon'

type ArtworkControlsProps = {
  artworks: Artworks
  faces: PrintableFace[]
  face: PrintableFace | null
  isKitFocused: boolean
  fullViewLabel?: string
  onSelectFace: (id: string) => void
  onShowFullKit: () => void
  onUpload: (event: ChangeEvent<HTMLInputElement>) => void
  onRemove: () => void
  onUseSample: () => void
}

export function ArtworkControls({
  artworks,
  faces,
  face,
  isKitFocused,
  fullViewLabel = 'Show full kit',
  onSelectFace,
  onShowFullKit,
  onUpload,
  onRemove,
  onUseSample,
}: ArtworkControlsProps) {
  if (!face) {
    return (
      <section className="field artwork-field">
        <h2>
          <span className="step">03</span> Add your artwork
        </h2>
        <p className="face-help">Add a piece to the scene to choose a printable face.</p>
      </section>
    )
  }
  const faceGroups = [...new Set(faces.map((item) => item.group))]
  const artwork = artworks[face.id]
  const fileName = artwork?.name || 'Default finish'
  const loading = artwork?.loading ?? false
  const uploadError = artwork?.error
  return (
    <section className="field artwork-field">
      <h2>
        <span className="step">03</span> Add your artwork
      </h2>
      <label className="field-label" htmlFor="printable-face">
        Printable face
      </label>
      <div className="face-control">
        <select id="printable-face" value={face.id} onChange={(event) => onSelectFace(event.target.value)} aria-describedby="face-help">
          {faceGroups.map((group) => (
            <optgroup key={group} label={group}>
              {faces
                .filter((item) => item.group === group)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                    {artworks[item.id]?.image ? ' · artwork added' : ''}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <button className="sel" onClick={() => onSelectFace(face.id)} title="View selected face" aria-label="View selected face">
          <Icon name="rotate" size={16} />
        </button>
      </div>
      <p id="face-help" className="face-help">
        Each face has its own artwork. Selecting a face turns it toward you.
      </p>
      {isKitFocused && (
        <button className="text-button full-kit-button" onClick={onShowFullKit}>
          {fullViewLabel} <Icon name="arrow" size={14} />
        </button>
      )}
      <p className="editing-face">
        {face.group} · {face.label}
      </p>
      <label className="upload-btn">
        <Icon name="upload" size={23} />
        <strong>{loading ? 'Opening artwork…' : 'Upload your design'}</strong>
        <span>PNG, JPG or WebP · up to 20 MB</span>
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onUpload} aria-label="Upload your design" />
      </label>
      <div className="file-status" aria-live="polite">
        <span className="status-dot" />
        <span title={fileName}>{fileName}</span>
        {(artwork?.image || loading) && (
          <button onClick={onRemove} aria-label="Remove artwork">
            ×
          </button>
        )}
      </div>
      {uploadError && (
        <p className="upload-error" role="alert">
          {uploadError}
        </p>
      )}
      <button className="text-button" onClick={onUseSample}>
        Try sample artwork <Icon name="arrow" size={14} />
      </button>
    </section>
  )
}
