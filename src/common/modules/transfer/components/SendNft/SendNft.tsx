import React, { FC, memo } from 'react'
import { TextStyle, View } from 'react-native'

import shortenAddress from '@ambire-common/utils/shortenAddress'
import Collectible from '@common/components/Collectible'
import ItemPanel from '@common/components/ItemPanel'
import Text from '@common/components/Text'
import { isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import getTokenAndAmountSelectorStyles from '@common/components/TokenAndAmountSelector/styles'

import type { TransferNft } from '@ambire-common/interfaces/transfer'
import type { Validation } from '@ambire-common/services/validations'
import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks

const NFT_IMAGE_SIZE = 56
// Long ids (e.g. the 77 digits of an ENS name) have no spaces to wrap at, which the web
// needs to be told to do; native wraps them on its own
const TOKEN_ID_TEXT_STYLE = isWeb ? ({ wordBreak: 'break-all' } as TextStyle) : undefined

type Props = {
  nft: TransferNft
  validation: Validation
}

/**
 * Shows the NFT that is being sent, in place of the token and amount fields. Framed the same way
 * as those fields, so both modes of the form look alike.
 */
const SendNft: FC<Props> = ({ nft, validation }) => {
  const { t } = useTranslation()
  const { styles } = useTheme(getTokenAndAmountSelectorStyles)
  const { state: networks } = useController('NetworksController', selectNetworks)

  const network = networks.find(({ chainId }) => chainId === nft.chainId)
  // The portfolio has no name for collections it can't read one from
  const collectionName = nft.collectionName || shortenAddress(nft.address, 13)
  const isError = validation.severity === 'error' && !!validation.message

  return (
    <>
      <View style={[styles.outerContainer, isError && styles.outerContainerError]}>
        <ItemPanel style={{ ...styles.container, ...(isError ? styles.containerError : {}) }}>
          <Text type="label" appearance="secondaryText" style={spacings.mbSm}>
            {t('Send NFT')}
          </Text>
          <View style={[flexbox.directionRow, flexbox.alignCenter]} testID="send-nft-details">
            <Collectible
              id={nft.tokenId}
              collectionData={{ name: collectionName, address: nft.address, chainId: nft.chainId }}
              size={NFT_IMAGE_SIZE}
              networks={networks}
            />
            <View style={[flexbox.flex1, spacings.mlSm]}>
              <Text type="rowTitle" numberOfLines={1} ellipsizeMode="tail">
                {collectionName}
              </Text>
              {/* In full, so the user can check exactly which NFT they send */}
              <Text
                type="rowSubtitle"
                appearance="secondaryText"
                style={TOKEN_ID_TEXT_STYLE}
                selectable
              >
                #{nft.tokenId.toString()}
              </Text>
              {!!network && (
                <Text type="caption" appearance="secondaryText">
                  {t('on {{networkName}}', { networkName: network.name })}
                </Text>
              )}
            </View>
          </View>
        </ItemPanel>
      </View>
      {isError && (
        <Text type="caption" appearance="errorText" style={styles.message}>
          {t(validation.message)}
        </Text>
      )}
    </>
  )
}

export default memo(SendNft)
