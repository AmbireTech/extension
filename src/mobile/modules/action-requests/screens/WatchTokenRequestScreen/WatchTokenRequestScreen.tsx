import React from 'react'
import { View } from 'react-native'

import AmountIcon from '@common/assets/svg/AmountIcon'
import DollarIcon from '@common/assets/svg/DollarIcon'
import ValueIcon from '@common/assets/svg/ValueIcon'
import Alert from '@common/components/Alert/Alert'
import CoingeckoConfirmedBadge from '@common/components/CoingeckoConfirmedBadge'
import NetworkBadge from '@common/components/NetworkBadge'
import Spinner from '@common/components/Spinner'
import Text from '@common/components/Text'
import TokenIcon from '@common/components/TokenIcon'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import ActionFooter from '@common/modules/action-requests/components/ActionFooter'
import { REQUEST_FOOTER_LAYOUT_STYLE } from '@common/modules/sign-account-op/components/Footer/getFeeFooterContainerStyle'
import ActionHeader from '@common/modules/action-requests/components/ActionHeader'
import DappSafetyBanners from '@common/modules/action-requests/components/DappSafetyBanners'
import useWatchToken from '@common/modules/action-requests/hooks/useWatchToken'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'

import getStyles from './styles'

export type TokenData = {
  address: string
  name: string
  symbol: string
  decimals: number
  image: string
}

const WatchTokenRequestScreen = () => {
  const { t } = useTranslation()
  const { theme, styles } = useTheme(getStyles)
  const {
    tokenData,
    tokenNetwork,
    isLoading,
    showAlreadyInPortfolioMessage,
    networkWithFailedRPC,
    tokenTypeEligibility,
    tokenValidation,
    tokenValidationError,
    handleCancel,
    isTokenCustom,
    temporaryToken,
    handleAddToken,
    tokenDetails,
    dappSafetyBanners,
    holdToProceed
  } = useWatchToken()

  if (networkWithFailedRPC && networkWithFailedRPC?.length > 0 && !!temporaryToken) {
    return <Alert type="error" title={t('This network RPC is failing')} />
  }
  if (isLoading && tokenTypeEligibility === undefined) {
    return (
      <View style={[flexbox.flex1, flexbox.alignCenter, flexbox.justifyCenter]}>
        <Spinner />
      </View>
    )
  }

  return (
    <MobileLayoutContainer
      withHorizontalPadding
      header={<ActionHeader />}
      footerStyle={REQUEST_FOOTER_LAYOUT_STYLE}
      footer={
        <ActionFooter
          onReject={handleCancel}
          onResolve={handleAddToken}
          holdToProceed={holdToProceed}
          resolveButtonText={isLoading ? t('Adding token...') : t('Add token')}
          resolveDisabled={
            isLoading ||
            showAlreadyInPortfolioMessage ||
            (!temporaryToken && !tokenTypeEligibility) ||
            !!tokenValidation?.error?.message ||
            !temporaryToken?.address ||
            !temporaryToken?.symbol ||
            !temporaryToken?.decimals
          }
        />
      }
    >
      {/* Scrolls on short screens, so the whole body can be seen */}
      <MobileLayoutWrapperMainContent withScroll withHorizontalPadding={false}>
        <View style={styles.container}>
          <DappSafetyBanners banners={dappSafetyBanners} style={styles.dappSafetyBanners} />
          <View style={styles.content}>
            <View style={styles.contentHeader}>
              <Text weight="medium" fontSize={20} style={spacings.mbLg} numberOfLines={1}>
                {t('Add suggested token')}
              </Text>
              <View style={[flexbox.directionRow, flexbox.alignCenter]}>
                <View style={[spacings.mb, spacings.mrTy]}>
                  <TokenIcon
                    withContainer
                    chainId={tokenNetwork?.chainId}
                    containerHeight={40}
                    containerWidth={40}
                    networkSize={16}
                    address={tokenData?.address}
                    width={40}
                    height={40}
                  />
                </View>
                <Text weight="semiBold" fontSize={20} numberOfLines={1} style={spacings.mbTy}>
                  {tokenData?.symbol}
                </Text>
              </View>
              <NetworkBadge
                withOnPrefix
                chainId={tokenNetwork?.chainId}
                fontSize={12}
                style={{
                  backgroundColor: theme.primaryBackground,
                  ...spacings.mb,
                  ...spacings.pr
                }}
                withIcon={false}
              />
              {temporaryToken?.priceIn?.length ? (
                <View style={[flexbox.alignEnd]}>
                  {tokenData && (
                    <CoingeckoConfirmedBadge
                      text={t('Confirmed')}
                      address={tokenData.address}
                      network={tokenNetwork}
                    />
                  )}
                </View>
              ) : null}
            </View>

            <View style={styles.contentBody}>
              <Text fontSize={14} weight="medium" style={spacings.mbTy}>
                {t('Token info')}
              </Text>
              <View style={[styles.tokenInfoContainer, spacings.mbTy]}>
                <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mr]}>
                  <View style={styles.tokenInfoIconWrapper}>
                    <AmountIcon color={theme.secondaryText} />
                  </View>
                  <Text fontSize={14} color={theme.secondaryText}>
                    {t('Amount')}
                  </Text>
                </View>
                <Text weight="medium" fontSize={14} color={theme.secondaryText} numberOfLines={1}>
                  {tokenDetails?.balance || '0.00'} {tokenData?.symbol}
                </Text>
              </View>
              <View style={[styles.tokenInfoContainer, spacings.mbTy]}>
                <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mr]}>
                  <View style={styles.tokenInfoIconWrapper}>
                    <DollarIcon color={theme.secondaryText} />
                  </View>
                  <Text fontSize={14} color={theme.secondaryText}>
                    {t('Price')}
                  </Text>
                </View>
                <Text weight="medium" fontSize={14} color={theme.secondaryText}>
                  {isLoading ? (
                    <View style={[flexbox.flex1, flexbox.alignCenter, flexbox.justifyCenter]}>
                      <Spinner style={{ width: 18, height: 18 }} />
                    </View>
                  ) : (
                    tokenDetails?.priceUSDFormatted
                  )}
                </Text>
              </View>
              <View style={[styles.tokenInfoContainer]}>
                <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mr]}>
                  <View style={styles.tokenInfoIconWrapper}>
                    <ValueIcon color={theme.secondaryText} />
                  </View>
                  <Text fontSize={14} color={theme.secondaryText}>
                    {t('Value')}
                  </Text>
                </View>
                <Text weight="medium" fontSize={14} color={theme.secondaryText}>
                  {tokenDetails?.balanceUSDFormatted || '-'}
                </Text>
              </View>

              {!!showAlreadyInPortfolioMessage && (
                <View style={spacings.pt}>
                  <Alert
                    type="info"
                    title={
                      isTokenCustom
                        ? t('This token is already added as a custom token.')
                        : t('This token is already in your portfolio.')
                    }
                  />
                </View>
              )}

              {tokenData?.address && tokenValidationError?.message && (
                <View style={spacings.pt}>
                  <Alert
                    type={tokenValidationError.type === 'network' ? 'warning' : 'error'}
                    title={tokenValidationError.message}
                  />
                </View>
              )}

              {!tokenNetwork && !isLoading && !tokenValidationError?.message && (
                <View style={spacings.pt}>
                  <Alert type="error" title={t('This token type is not supported.')} />
                </View>
              )}
            </View>
          </View>
        </View>
      </MobileLayoutWrapperMainContent>
    </MobileLayoutContainer>
  )
}

export default React.memo(WatchTokenRequestScreen)
