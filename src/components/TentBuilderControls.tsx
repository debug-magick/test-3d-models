import { FLAG_SHAPE_OPTIONS, TENT_SIZE_OPTIONS } from '../products'
import { TABLE_SIZES, type TableSize } from '../scene/sizes'
import type { WallPanel } from '../scene/canopyOptions'
import { getTentBuilderLayout } from '../scene/layout'
import { TENT_BUILDER_PRESETS, type AccessoryCount, type TentBuilderConfiguration } from '../tentBuilder'
import { Choices } from './Choices'

const COUNT_OPTIONS: { key: AccessoryCount; label: string }[] = [
  { key: 0, label: 'None' },
  { key: 1, label: 'One' },
  { key: 2, label: 'Two' },
]
const WALL_PANEL_OPTIONS: { key: WallPanel; label: string }[] = [
  { key: 'none', label: 'Open' },
  { key: 'half', label: 'Half wall' },
  { key: 'full', label: 'Full wall' },
]
const TABLE_OPTIONS = (Object.keys(TABLE_SIZES) as TableSize[]).map((key) => ({ key, label: TABLE_SIZES[key].label }))

export function TentBuilderControls({ configuration, onChange }: { configuration: TentBuilderConfiguration; onChange: (configuration: TentBuilderConfiguration) => void }) {
  const update = (changes: Partial<TentBuilderConfiguration>) => onChange({ ...configuration, ...changes })
  const preset = TENT_BUILDER_PRESETS.find((item) => JSON.stringify(item.configuration) === JSON.stringify(configuration))?.key ?? ''
  const wallCount = Object.values(configuration.walls).filter((wall) => wall !== 'none').length
  const { tablesFitInside } = getTentBuilderLayout(configuration)
  return (
    <div className="tent-builder-controls">
      <div className="subfield">
        <span className="field-label">Start with a layout</span>
        <Choices value={preset} options={TENT_BUILDER_PRESETS} label="Tent layout" columns={3} onChange={(key) => onChange(TENT_BUILDER_PRESETS.find((item) => item.key === key)!.configuration)} />
      </div>
      <div className="subfield">
        <span className="field-label">Tent footprint</span>
        <Choices value={configuration.size} options={TENT_SIZE_OPTIONS} label="Tent footprint" onChange={(size) => update({ size })} columns={3} />
        <p className="builder-hint">10 ft overall height · aluminum folding frame</p>
      </div>
      <details className="builder-section" open>
        <summary>Walls <span>{wallCount ? `${wallCount} installed` : 'Open on all sides'}</span></summary>
        {(['back', 'left', 'right'] as const).map((side) => (
          <div className="subfield" key={side}>
            <span className="field-label">{side[0].toUpperCase() + side.slice(1)} wall</span>
            <Choices
              value={configuration.walls[side]}
              options={WALL_PANEL_OPTIONS}
              label={`${side[0].toUpperCase() + side.slice(1)} wall`}
              onChange={(wall) => update({ walls: { ...configuration.walls, [side]: wall } })}
              columns={3}
            />
          </div>
        ))}
        <p className="builder-hint">Front stays open. Inside and outside artwork are separate.</p>
      </details>
      <details className="builder-section">
        <summary>Flags <span>{configuration.flags ? `${configuration.flags} · ${configuration.flagSize.replace('ft', ' ft')}` : 'None'}</span></summary>
        <Choices value={configuration.flags} options={COUNT_OPTIONS} label="Flag quantity" onChange={(flags) => update({ flags })} columns={3} />
        {configuration.flags > 0 && (
          <>
            <div className="subfield">
              <span className="field-label">Flag shape</span>
              <Choices value={configuration.flagShape} options={FLAG_SHAPE_OPTIONS} label="Builder flag shape" onChange={(flagShape) => update({ flagShape })} columns={3} />
            </div>
            <div className="subfield">
              <span className="field-label">Flag height</span>
              <Choices value={configuration.flagSize} options={[{ key: '7ft', label: '7 ft' }, { key: '10ft', label: '10 ft' }, { key: '14ft', label: '14 ft' }]} label="Builder flag height" onChange={(flagSize) => update({ flagSize })} columns={3} />
            </div>
          </>
        )}
      </details>
      <details className="builder-section">
        <summary>Tables <span>{configuration.tables ? `${configuration.tables} · ${TABLE_SIZES[configuration.tableSize].label}` : 'None'}</span></summary>
        <Choices value={configuration.tables} options={COUNT_OPTIONS} label="Table quantity" onChange={(tables) => update({ tables })} columns={3} />
        {configuration.tables > 0 && (
          <div className="subfield">
            <span className="field-label">Table size</span>
            <Choices value={configuration.tableSize} options={TABLE_OPTIONS} label="Builder table size" onChange={(tableSize) => update({ tableSize })} columns={3} />
            <p className="builder-hint">{tablesFitInside ? 'Stretch-fit covers on folding tables.' : 'This table arrangement sits in front of the tent to keep the frame clear.'}</p>
          </div>
        )}
      </details>
      <details className="builder-section">
        <summary>Roll-up banners <span>{configuration.banners ? `${configuration.banners} installed` : 'None'}</span></summary>
        <Choices value={configuration.banners} options={COUNT_OPTIONS} label="Banner quantity" onChange={(banners) => update({ banners })} columns={3} />
        <p className="builder-hint">Freestanding banners with aluminum bases.</p>
      </details>
    </div>
  )
}
