import { createContext, useContext, useMemo } from 'react'
import { makeBrandTexture, makeFittedTexture, NAVY } from './print'
import { useDispose } from './resources'

export type Artwork = { image: HTMLImageElement | null; name: string; loading?: boolean; error?: string }
export type Artworks = Partial<Record<string, Artwork>>
export const ArtworkContext = createContext<Artworks>({})
export const ArtworkScope = createContext('')
export const FocusedObject = createContext<string | null>(null)

export function useArtwork(face: string) {
  const scope = useContext(ArtworkScope)
  return useContext(ArtworkContext)[`${scope}.${face}`]?.image ?? null
}

/** Each surface owns its texture; editing a neighbouring face cannot replace it. */
export function usePrintTexture(
  face: string,
  aspect: number,
  { branded = true, vertical = false, mirror = false, background = NAVY, preserveAspect = false } = {},
) {
  const artwork = useArtwork(face)
  const texture = useMemo(() => {
    const textureMap = artwork
      ? makeFittedTexture(artwork, aspect, preserveAspect ? 'contain' : 'expand', background)
      : branded
        ? makeBrandTexture(aspect, vertical)
        : null
    if (textureMap && mirror) {
      textureMap.repeat.x = -1
      textureMap.offset.x = 1
    }
    return textureMap
  }, [artwork, aspect, branded, vertical, mirror, background, preserveAspect])
  useDispose(texture)
  return texture
}
