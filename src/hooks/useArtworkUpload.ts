import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import type { Artwork, Artworks } from '../scene/artwork'
import { loadImage } from '../scene/print'

const MAX_ARTWORK_BYTES = 20 * 1024 * 1024
const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']

export function useArtworkUpload() {
  const [artworks, setArtworks] = useState<Artworks>({})
  const requestsByFace = useRef<Record<string, number>>({})
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  function updateArtwork(faceId: string, changes: Partial<Artwork>) {
    setArtworks((previous) => ({
      ...previous,
      [faceId]: { image: null, name: '', ...previous[faceId], ...changes },
    }))
  }

  function removeArtwork(faceId: string) {
    requestsByFace.current[faceId] = (requestsByFace.current[faceId] ?? 0) + 1
    setArtworks((previous) => {
      const remaining = { ...previous }
      delete remaining[faceId]
      return remaining
    })
  }

  async function applyArtwork(faceId: string, url: string, name: string, revokeUrl = false) {
    // Capture the destination before decoding: changing selection never redirects an upload.
    const requestId = (requestsByFace.current[faceId] ?? 0) + 1
    requestsByFace.current[faceId] = requestId
    updateArtwork(faceId, { loading: true, error: '' })

    const isCurrentRequest = () => mounted.current && requestId === requestsByFace.current[faceId]

    try {
      const image = await loadImage(url)
      if (isCurrentRequest()) {
        updateArtwork(faceId, { image, name })
      }
    } catch {
      if (isCurrentRequest()) {
        updateArtwork(faceId, { error: 'This image couldn’t be opened. Try a PNG, JPG or WebP file.' })
      }
    } finally {
      if (revokeUrl) {
        URL.revokeObjectURL(url)
      }
      if (isCurrentRequest()) {
        updateArtwork(faceId, { loading: false })
      }
    }
  }

  function uploadArtwork(faceId: string, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      return false
    }

    if (!ACCEPTED_IMAGE_TYPES.includes(file.type) || file.size > MAX_ARTWORK_BYTES) {
      updateArtwork(faceId, { error: 'Choose a PNG, JPG or WebP image under 20 MB.' })
      return false
    }

    void applyArtwork(faceId, URL.createObjectURL(file), file.name, true)
    return true
  }

  return { artworks, applyArtwork, uploadArtwork, removeArtwork }
}
