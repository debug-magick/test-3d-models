import { ArtworkObject } from './ArtworkObject'
import { Canopy, type WallMode } from './Canopy'
import { Flag } from './Flag'
import { TableCover } from './TableCover'
import { RollUpBanner } from './RollUpBanner'
import { getPremiumKitLayout } from './layout'

const SIZE = '10x20' as const

/** Each printable surface in the premium kit has its own artwork. */
export function PremiumKit({ logo, walls = 'back' }: { logo: HTMLImageElement | null; walls?: WallMode }) {
  const { flagOffsetX, flagPositionZ, bannerOffsetX, bannerPositionZ, tableOffsetX, tablePositionZ } = getPremiumKitLayout()

  return (
    <group>
      <ArtworkObject id="premium.canopy">
        <Canopy logo={logo} size={SIZE} walls={walls} />
      </ArtworkObject>

      {/* Feather flags flank the tent. */}
      <ArtworkObject id="premium.flag-left">
        <Flag size="12ft" position={[-flagOffsetX, 0, flagPositionZ]} side={-1} />
      </ArtworkObject>
      <ArtworkObject id="premium.flag-right">
        <Flag size="12ft" position={[flagOffsetX, 0, flagPositionZ]} side={1} />
      </ArtworkObject>

      {/* Roll-up banner stands on the outer edges. */}
      <ArtworkObject id="premium.banner-left">
        <RollUpBanner position={[-bannerOffsetX, 0, bannerPositionZ]} />
      </ArtworkObject>
      <ArtworkObject id="premium.banner-right">
        <RollUpBanner position={[bannerOffsetX, 0, bannerPositionZ]} />
      </ArtworkObject>

      {/* Two table covers side by side at the front of the tent. */}
      <group position={[-tableOffsetX, 0, tablePositionZ]}>
        <ArtworkObject id="premium.table-left">
          <TableCover />
        </ArtworkObject>
      </group>
      <group position={[tableOffsetX, 0, tablePositionZ]}>
        <ArtworkObject id="premium.table-right">
          <TableCover />
        </ArtworkObject>
      </group>
    </group>
  )
}
