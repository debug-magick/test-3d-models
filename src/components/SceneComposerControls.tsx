import { useState } from 'react'
import {
  FLAG_SHAPE_OPTIONS,
  FLAG_SIZE_OPTIONS,
  PRINT_SIDE_OPTIONS,
  TABLE_SIZE_OPTIONS,
  TENT_SIZE_OPTIONS,
  WALL_PANEL_OPTIONS,
  YARD_SIGN_SIZE_OPTIONS,
} from '../products'
import { addSceneItem, randomizeScene } from '../scene/composition'
import {
  EMPTY_SCENE,
  SCENE_ITEM_TYPES,
  SCENE_LIMITS,
  SCENE_PRESETS,
  getSceneItemLabel,
  type SceneComposition,
  type SceneItem,
  type SceneItemType,
} from '../sceneComposer'
import { Choices } from './Choices'
import { Icon } from './Icon'

const SIDE_OPTIONS: { key: 1 | -1; label: string }[] = [
  { key: -1, label: 'Sail to the left' },
  { key: 1, label: 'Sail to the right' },
]
const WALL_SIDES = ['back', 'left', 'right'] as const

const metres = (value: number) => `${value.toFixed(1)} m`
const degrees = (value: number) => `${Math.round(value)}°`
const capitalise = (word: string) => word[0].toUpperCase() + word.slice(1)

function PlacementSlider({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  format: (value: number) => string
  onChange: (value: number) => void
}) {
  return (
    <label className="placement-control">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} onChange={(event) => onChange(Number(event.target.value))} />
      <output>{format(value)}</output>
    </label>
  )
}

/** The options a piece offers depend on its type; placement is shared by all of them. */
function PieceOptions({ item, onChange }: { item: SceneItem; onChange: (changes: Partial<SceneItem>) => void }) {
  switch (item.type) {
    case 'canopy':
      return (
        <>
          <div className="subfield">
            <span className="field-label">Footprint</span>
            <Choices value={item.size} options={TENT_SIZE_OPTIONS} label="Footprint" onChange={(size) => onChange({ size })} columns={3} />
          </div>
          {WALL_SIDES.map((side) => (
            <div className="subfield" key={side}>
              <span className="field-label">{capitalise(side)} wall</span>
              <Choices
                value={item.walls[side]}
                options={WALL_PANEL_OPTIONS}
                label={`${capitalise(side)} wall`}
                onChange={(wall) => onChange({ walls: { ...item.walls, [side]: wall } })}
                columns={3}
              />
            </div>
          ))}
        </>
      )
    case 'flag':
      return (
        <>
          <div className="subfield">
            <span className="field-label">Shape</span>
            <Choices value={item.shape} options={FLAG_SHAPE_OPTIONS} label="Flag shape" onChange={(shape) => onChange({ shape })} columns={3} />
          </div>
          <div className="subfield">
            <span className="field-label">Height</span>
            <Choices value={item.size} options={FLAG_SIZE_OPTIONS} label="Flag height" onChange={(size) => onChange({ size })} columns={3} />
          </div>
          <div className="subfield">
            <span className="field-label">Sail</span>
            <Choices value={item.side} options={SIDE_OPTIONS} label="Sail side" onChange={(side) => onChange({ side })} />
          </div>
        </>
      )
    case 'table':
      return (
        <div className="subfield">
          <span className="field-label">Table size</span>
          <Choices value={item.size} options={TABLE_SIZE_OPTIONS} label="Table size" onChange={(size) => onChange({ size })} columns={3} />
        </div>
      )
    case 'yard':
      return (
        <>
          <div className="subfield">
            <span className="field-label">Sign size</span>
            <Choices value={item.size} options={YARD_SIGN_SIZE_OPTIONS} label="Sign size" onChange={(size) => onChange({ size })} />
          </div>
          <div className="subfield">
            <span className="field-label">Print sides</span>
            <Choices
              value={item.doubleSided ? 'double' : 'single'}
              options={PRINT_SIDE_OPTIONS}
              label="Print sides"
              onChange={(value) => onChange({ doubleSided: value === 'double' })}
            />
          </div>
        </>
      )
    case 'banner':
      return <p className="builder-hint">Freestanding banner with an aluminum base. Front and back print separately.</p>
    case 'pen':
      return <p className="builder-hint">A 14 cm stylus pen resting on the ground; the print wraps the upper barrel.</p>
  }
}

export function SceneComposerControls({ scene, onChange }: { scene: SceneComposition; onChange: (scene: SceneComposition) => void }) {
  const [expanded, setExpanded] = useState<string | null>(null)
  const { items } = scene
  const preset = SCENE_PRESETS.find((option) => JSON.stringify(option.scene) === JSON.stringify(scene))?.key ?? ''
  const isFull = items.length >= SCENE_LIMITS.maxItems

  function add(type: SceneItemType) {
    const item = addSceneItem(type, items)
    setExpanded(item.id)
    onChange({ items: [...items, item] })
  }

  function update(id: string, changes: Partial<SceneItem>) {
    onChange({ items: items.map((item) => (item.id === id ? ({ ...item, ...changes } as SceneItem) : item)) })
  }

  function remove(id: string) {
    onChange({ items: items.filter((item) => item.id !== id) })
  }

  return (
    <div className="scene-composer">
      <div className="subfield">
        <span className="field-label">Start with a layout</span>
        <Choices
          value={preset}
          options={SCENE_PRESETS}
          label="Scene layout"
          columns={3}
          onChange={(key) => onChange(SCENE_PRESETS.find((option) => option.key === key)!.scene)}
        />
        <div className="scene-actions">
          <button className="sel" onClick={() => onChange(randomizeScene())}>
            <Icon name="shuffle" size={14} /> Shuffle a random scene
          </button>
          <button className="sel" onClick={() => onChange(EMPTY_SCENE)} disabled={!items.length} title="Remove every piece">
            Clear
          </button>
        </div>
      </div>
      <div className="subfield">
        <span className="field-label">Add a piece</span>
        <div className="selector" role="group" aria-label="Add a piece" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
          {SCENE_ITEM_TYPES.map(({ key, label }) => (
            <button key={key} className="sel add-piece" disabled={isFull} onClick={() => add(key)}>
              <Icon name="plus" size={12} /> {label}
            </button>
          ))}
        </div>
        <p className="builder-hint">
          {items.length} of {SCENE_LIMITS.maxItems} pieces. Each keeps its own position, turn, and artwork. New pieces take the nearest free spot.
        </p>
      </div>
      {items.length === 0 && <p className="builder-hint">The stage is empty. Add a piece or shuffle a random scene.</p>}
      {items.map((item) => (
        <details
          key={item.id}
          className="builder-section scene-piece"
          open={expanded === item.id}
          onToggle={(event) => setExpanded(event.currentTarget.open ? item.id : expanded === item.id ? null : expanded)}
        >
          <summary>
            {getSceneItemLabel(item)}{' '}
            <span>
              {metres(item.x)} · {metres(item.z)} · {degrees(item.rotation)}
            </span>
          </summary>
          <PieceOptions item={item} onChange={(changes) => update(item.id, changes)} />
          <div className="placement-grid">
            <PlacementSlider
              label="Left · right"
              value={item.x}
              min={-SCENE_LIMITS.range}
              max={SCENE_LIMITS.range}
              step={0.1}
              format={metres}
              onChange={(x) => update(item.id, { x })}
            />
            <PlacementSlider
              label="Back · front"
              value={item.z}
              min={-SCENE_LIMITS.range}
              max={SCENE_LIMITS.range}
              step={0.1}
              format={metres}
              onChange={(z) => update(item.id, { z })}
            />
            <PlacementSlider label="Turn" value={item.rotation} min={-180} max={180} step={5} format={degrees} onChange={(rotation) => update(item.id, { rotation })} />
          </div>
          <button className="text-button remove-piece" onClick={() => remove(item.id)}>
            <Icon name="trash" size={14} /> Remove {getSceneItemLabel(item).toLowerCase()}
          </button>
        </details>
      ))}
    </div>
  )
}
