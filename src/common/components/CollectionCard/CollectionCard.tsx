import React, { FC, useMemo } from 'react'
import { View, ViewStyle } from 'react-native'

import { useTranslation } from '@common/config/localization'

import { Network } from '@ambire-common/interfaces/network'
import shortenAddress from '@ambire-common/utils/shortenAddress'
import Badge from '@common/components/Badge'
import Collectible from '@common/components/Collectible'
import { COLLECTIBLE_SIZE } from '@common/components/Collectible/styles'
import CollectionThumbnail from '@common/components/CollectionThumbnail'
import { SelectedCollectible } from '@common/components/CollectibleModal'
import NetworkIcon from '@common/components/NetworkIcon'
import { NetworkIconIdType } from '@common/components/NetworkIcon/NetworkIcon'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import spacings, { ITEM_GAP } from '@common/styles/spacings'
import { BORDER_RADIUS_CARD, getConcentricRadius, getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { getUiType } from '@common/utils/uiType'

import getStyles, { COLLECTION_CARD_PADDING } from './styles'

interface Props {
  address: string
  name: string
  chainId: NetworkIconIdType
  collectibles: bigint[]
  priceIn: {
    baseCurrency: string
    price: number
  }[]
  openCollectibleModal?: (collectible: SelectedCollectible) => void
  networks: Network[]
  /** Labels a collection the user added themselves, which shows only the collectibles they added */
  isCustom?: boolean
  /** Turns the card grey inside a sheet, as it is white on the page */
  style?: ViewStyle
}

const { isTab } = getUiType()
// The thumbnails in the card's corners are concentric with it
const THUMBNAIL_RADIUS = getConcentricRadius(BORDER_RADIUS_CARD, COLLECTION_CARD_PADDING)
const THUMBNAILS_GAP_STYLE = { columnGap: ITEM_GAP, rowGap: ITEM_GAP }

const CollectionCard: FC<Props> = ({
  address,
  name,
  chainId,
  collectibles,
  priceIn,
  openCollectibleModal,
  networks,
  isCustom,
  style
}) => {
  const { t } = useTranslation()
  const { theme, styles } = useTheme(getStyles)
  // The portfolio has no name for collections that don't implement ERC721Metadata
  const label = name || shortenAddress(address, 13)

  const networkData = useMemo(() => {
    return networks.find(({ chainId: nChainId }) => chainId === nChainId.toString())
  }, [chainId, networks])

  return (
    <View style={[styles.container, style]}>
      <View
        style={[
          flexbox.directionRow,
          flexbox.alignCenter,
          flexbox.justifySpaceBetween,
          spacings.mbTy,
          flexbox.flex1
        ]}
      >
        <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.flex1, spacings.mrXl]}>
          <Text testID="collection-item" weight="medium" numberOfLines={1} lineBreakMode="tail">
            {label}
          </Text>
          <View
            style={{
              minWidth: 20,
              height: 20,
              ...flexbox.center,
              ...spacings.mlTy,
              borderRadius: getPillRadius(20),
              backgroundColor: theme.secondaryBackground
            }}
          >
            <Text fontSize={12} appearance="secondaryText">
              {collectibles.length}
            </Text>
          </View>
          {isCustom && <Badge text={t('Custom')} style={spacings.mlTy} />}
        </View>
        <View style={[flexbox.directionRow, flexbox.alignCenter]}>
          <View
            style={{
              backgroundColor: theme.secondaryBackground,
              borderRadius: (isTab ? 20 : 16) / 2,
              width: isTab ? 20 : 16,
              height: isTab ? 20 : 16,
              ...(isTab ? spacings.mrTy : spacings.mrMi)
            }}
          >
            <NetworkIcon
              size={isTab ? 20 : 16}
              id={(networkData && networkData.chainId.toString()) || ''}
            />
          </View>
          <Text fontSize={isTab ? 14 : 12} appearance="secondaryText">
            {networkData?.name || 'Unknown Network'}
          </Text>
        </View>
      </View>
      <View style={[flexbox.directionRow, flexbox.wrap, THUMBNAILS_GAP_STYLE]}>
        {!collectibles.length && (
          <View>
            <CollectionThumbnail
              address={address}
              chainId={BigInt(chainId)}
              size={COLLECTIBLE_SIZE}
              networks={networks}
            />
          </View>
        )}
        {collectibles.map((collectible) => (
          <Collectible
            borderRadius={THUMBNAIL_RADIUS}
            key={address + collectible}
            id={collectible}
            collectionData={{
              name: label,
              address,
              chainId: BigInt(chainId),
              priceIn: priceIn.length ? priceIn[0] : null
            }}
            openCollectibleModal={openCollectibleModal}
            networks={networks}
          />
        ))}
      </View>
    </View>
  )
}

export default React.memo(CollectionCard)
