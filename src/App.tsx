import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { ArtworkControls } from './components/ArtworkControls'
import { Header } from './components/Header'
import { ProductPanel } from './components/ProductPanel'
import { PreviewStage } from './components/PreviewStage'
import { useArtworkUpload } from './hooks/useArtworkUpload'
import { usePreviewZoom } from './hooks/usePreviewZoom'
import { useReducedMotion } from './hooks/useReducedMotion'
import { DEFAULT_CONFIGURATION, isKit, type ProductConfiguration, type RotationSpeed, type ModelKey } from './products'
import { getPrintableFaces, type FaceFocus } from './scene/faces'
import type { EnvironmentMode } from './scene/Ground'
import { loadImage } from './scene/print'
import logoUrl from './assets/packeze-favicon.webp'
import sampleUrl from './assets/event-display/Screenshot 2026-05-26 at 6.00.32 PM 2-1781915438822(1).png'
import './App.css'

const PRODUCT_TRANSITION_MS = 180

export default function App() {
  const [configuration, setConfiguration] = useState<ProductConfiguration>(DEFAULT_CONFIGURATION)
  const [renderedProduct, setRenderedProduct] = useState<ModelKey>(DEFAULT_CONFIGURATION.model)
  const [selectedFaces, setSelectedFaces] = useState<Partial<Record<ModelKey, string>>>({})
  const [focusRequest, setFocusRequest] = useState<{ model: ModelKey; request: number } | null>(null)
  const [autoRotate, setAutoRotate] = useState(true)
  const [breeze, setBreeze] = useState(true)
  const [showPerson, setShowPerson] = useState(false)
  const [rotationSpeed, setRotationSpeed] = useState<RotationSpeed>('normal')
  const [environment, setEnvironment] = useState<EnvironmentMode>('studio')
  const [resetRequest, setResetRequest] = useState(0)
  const [logo, setLogo] = useState<HTMLImageElement | null>(null)
  const reducedMotion = useReducedMotion()
  const zoomControls = usePreviewZoom()
  const { setZoom } = zoomControls
  const { artworks, applyArtwork, uploadArtwork, removeArtwork } = useArtworkUpload()
  const selectedProduct = configuration.model

  const faces = useMemo(() => getPrintableFaces(configuration), [configuration])
  // A composed scene may be empty, in which case there is nothing to print on.
  const selectedFace = faces.find((face) => face.id === selectedFaces[selectedProduct]) ?? faces[0] ?? null
  const renderedConfiguration = useMemo(() => ({ ...configuration, model: renderedProduct }), [configuration, renderedProduct])
  const focus = useMemo<FaceFocus | null>(() => {
    if (!selectedFace || focusRequest?.model !== renderedProduct || selectedProduct !== renderedProduct) {
      return null
    }
    return { face: selectedFace, request: focusRequest.request }
  }, [focusRequest, renderedProduct, selectedProduct, selectedFace])
  const focusedObject = focus && isKit(renderedProduct) ? focus.face.objectId : null

  useEffect(() => {
    let mounted = true
    loadImage(logoUrl)
      .then((image) => {
        if (mounted) {
          setLogo(image)
        }
      })
      .catch(() => {})
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (selectedProduct === renderedProduct) {
      return
    }
    const timeout = window.setTimeout(
      () => {
        setRenderedProduct(selectedProduct)
        setZoom(1)
      },
      reducedMotion ? 0 : PRODUCT_TRANSITION_MS,
    )
    return () => window.clearTimeout(timeout)
  }, [selectedProduct, renderedProduct, reducedMotion, setZoom])

  function changeConfiguration(changes: Partial<ProductConfiguration>) {
    setConfiguration((previous) => {
      const unchanged = Object.entries(changes).every(([key, value]) => previous[key as keyof ProductConfiguration] === value)
      return unchanged ? previous : { ...previous, ...changes }
    })
    if (changes.model || changes.builder || changes.scene) {
      setFocusRequest(null)
      if (changes.builder || changes.scene) setZoom(1)
    }
  }

  function focusFace(faceId: string) {
    setSelectedFaces((previous) => ({ ...previous, [selectedProduct]: faceId }))
    setFocusRequest((previous) => ({ model: selectedProduct, request: (previous?.request ?? 0) + 1 }))
    setAutoRotate(false)
    setZoom(1)
  }

  function resetView() {
    setFocusRequest(null)
    setZoom(1)
    setResetRequest((previous) => previous + 1)
  }

  function togglePerson() {
    // Return from artwork detail to a true-scale view of the whole product.
    if (focus) {
      setShowPerson(true)
      resetView()
    } else {
      setShowPerson((previous) => !previous)
      setZoom(1)
    }
  }

  function upload(event: ChangeEvent<HTMLInputElement>) {
    if (selectedFace && uploadArtwork(selectedFace.id, event)) {
      focusFace(selectedFace.id)
    }
  }

  function applySampleArtwork() {
    if (!selectedFace) {
      return
    }
    void applyArtwork(selectedFace.id, sampleUrl, 'Gutter Guardian sample')
    focusFace(selectedFace.id)
  }

  return (
    <div className="app">
      <Header />
      <div className="workspace">
        <ProductPanel configuration={configuration} onChange={changeConfiguration}>
          <ArtworkControls
            artworks={artworks}
            faces={faces}
            face={selectedFace}
            isKitFocused={!!focusedObject}
            fullViewLabel={selectedProduct === 'scene' ? 'Show full scene' : 'Show full kit'}
            onSelectFace={focusFace}
            onShowFullKit={resetView}
            onUpload={upload}
            onRemove={() => selectedFace && removeArtwork(selectedFace.id)}
            onUseSample={applySampleArtwork}
          />
        </ProductPanel>
        <PreviewStage
          configuration={renderedConfiguration}
          isTransitioning={selectedProduct !== renderedProduct}
          artworks={artworks}
          logo={logo}
          focus={focus}
          focusedObject={focusedObject}
          reducedMotion={reducedMotion}
          autoRotate={autoRotate}
          rotationSpeed={rotationSpeed}
          breeze={breeze}
          showPerson={showPerson && !focus}
          environment={environment}
          reset={resetRequest}
          zoomControls={zoomControls}
          onToggleRotation={() => setAutoRotate((previous) => !previous)}
          onRotationSpeedChange={setRotationSpeed}
          onBreezeChange={setBreeze}
          onTogglePerson={togglePerson}
          onEnvironmentChange={setEnvironment}
          onReset={resetView}
        />
      </div>
    </div>
  )
}
