import React, { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'

import { Dapp } from '@ambire-common/interfaces/dapp'
import ConnectedIcon from '@common/assets/svg/ConnectedIcon'
import SettingsIcon from '@common/assets/svg/SettingsIcon'
import StarIcon from '@common/assets/svg/StarIcon'
import TwitterLogo from '@common/assets/svg/TwitterLogo'
import Badge from '@common/components/Badge'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import ManifestImage from '@common/components/ManifestImage'
import Text from '@common/components/Text'
import { isMobile } from '@common/config/env'
import useController from '@common/hooks/useController'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useIsDappIconHidden from '@common/hooks/useIsDappIconHidden'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import TrustedIcon from '@common/modules/action-requests/components/DAppConnect/TrustedIcon'
import { ROUTES } from '@common/modules/router/constants/common'
import spacings, { SPACING_TY } from '@common/styles/spacings'
import { getIconTileRadius, hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import { openInTab } from '@common/utils/links/links'

import ManageApp from '../ManageApp'
import getStyles from './styles'

function formatTVL(tvl: number) {
  let formatted
  if (tvl >= 1_000_000_000) {
    formatted = `${(tvl / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`
  } else if (tvl >= 1_000_000) {
    formatted = `${(tvl / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  } else if (tvl >= 1_000) {
    formatted = `${(tvl / 1_000).toFixed(1).replace(/\.0$/, '')}k`
  } else {
    formatted = tvl.toString()
  }

  return `TVL: $${formatted}`
}

type DappItemProps = Dapp & {
  onPressOverride?: () => void
  isInSettings?: boolean
}

const DappItem = (dapp: DappItemProps) => {
  const {
    id,
    url,
    name,
    icon,
    description,
    isConnected,
    isFeatured,
    isCustom,
    favorite,
    blacklisted,
    isTrustedByUser,
    tvl,
    twitter,
    onPressOverride,
    isInSettings
  } = dapp
  const { styles, theme } = useTheme(getStyles)
  const { dispatch: dappsDispatch } = useController('DappsController')
  const isDappIconHidden = useIsDappIconHidden()
  // The initials show in place of a hidden icon, see `useIsDappIconHidden`
  const shownIcon = isDappIconHidden ? '' : icon || ''
  const { t } = useTranslation()
  const navigation = useNavigation()

  // The user vouched for this app, so its hosting is no longer flagged here either.
  const isSuspiciousHosting = blacklisted === 'SUSPICIOUS_HOSTING' && !isTrustedByUser

  const getCardBackground = (hovered: boolean) => {
    if (blacklisted === 'BLACKLISTED') return theme.errorBackground
    if (isSuspiciousHosting) return theme.warningBackground
    // In the manage sheet it is a card inside a sheet, which is grey, and it can't be pressed
    if (isInSettings) return theme.secondaryBackground
    return hovered ? theme.secondaryBackground : theme.primaryBackground
  }

  const [bindAnim, animStyle, isCardHovered] = useCustomHover({
    property: 'backgroundColor',
    values: {
      from: getCardBackground(false),
      to: getCardBackground(true)
    }
  })

  const [bindStarIconAnimation, starIconAnimationStyle] = useCustomHover({
    property: 'scaleX',
    values: { from: 1, to: 1.175 }
  })

  const [bindXIconAnimation, xIconAnimationStyle] = useCustomHover({
    property: 'scaleX',
    values: { from: 1, to: 1.175 }
  })

  const [bindSettingsIconAnimation, settingsIconAnimationStyle] = useCustomHover({
    property: 'scaleX',
    values: { from: 1, to: 1.175 }
  })

  const getInitials = useCallback((fullName: string) => {
    const words = fullName.split(' ').filter((word) => word.length > 0)
    return words.length > 0 ? words[0]?.[0]?.toUpperCase() : ''
  }, [])

  const fallbackIcon = useCallback(
    () => (
      <View style={styles.fallbackWrapper}>
        <Text color={theme.onAccent}>{getInitials(name)}</Text>
      </View>
    ),
    [name, getInitials, styles.fallbackWrapper, theme.onAccent]
  )

  const Container = isMobile ? View : 'div'
  const containerProps = isMobile
    ? { style: flexbox.flex1 }
    : { style: { display: 'flex', flex: 1 } }

  return (
    <View testID="dapp-wrapper" style={styles.dappItemWrapper}>
      <Container {...(containerProps as any)}>
        <AnimatedPressable
          // In the Manage app sheet it's a card among cards, so its content sits 16 in like theirs
          style={[styles.container, !!isInSettings && spacings.ph, animStyle]}
          onPress={() => {
            if (onPressOverride) {
              onPressOverride()
              return
            }

            dappsDispatch({
              type: 'method',
              params: { method: 'addToRecentDapps', args: [id] }
            })

            if (isMobile) {
              navigation.navigate(ROUTES.dappWebView, {
                state: { url, name }
              })
            } else {
              openInTab({ url })
            }
          }}
          {...bindAnim}
        >
          <View style={[flexbox.directionRow, !!description && spacings.mbSm]}>
            <View style={spacings.mrTy}>
              {/* Only default catalog apps are verified - passing the security checks alone isn't enough */}
              {blacklisted === 'VERIFIED' && !isCustom && (
                <View
                  style={{
                    position: 'absolute',
                    right: -4,
                    top: -3,
                    zIndex: 1
                  }}
                  dataSet={createGlobalTooltipDataSet({
                    // The "Manage app" bottom sheet renders another `DappItem` for the same dapp,
                    // which stays mounted (off-screen) even while closed. Suffixing the id keeps
                    // the two badges from matching the same GlobalTooltip anchor selector, which
                    // caused the tooltip to bind to the wrong (list) badge's position.
                    id: isInSettings ? `${id}-manage-app` : id,
                    content: t('Verified app'),
                    delayShow: 250,
                    border: `1px solid ${theme.successDecorative as string}`,
                    style: {
                      fontSize: 12,
                      backgroundColor: theme.successBackground as string,
                      padding: SPACING_TY,
                      color: theme.successDecorative as string
                    }
                  })}
                >
                  <TrustedIcon width={20} height={20} />
                </View>
              )}
              <ManifestImage
                uri={shownIcon}
                size={40}
                fallback={fallbackIcon}
                containerStyle={{
                  backgroundColor: theme.fill,
                  borderRadius: getIconTileRadius(40)
                }}
                iconScale={1}
              />
            </View>
            <View style={[flexbox.flex1]}>
              <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mbMi]}>
                <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.flex1]}>
                  <Text
                    weight="semiBold"
                    fontSize={14}
                    appearance="primaryText"
                    numberOfLines={1}
                    style={[text.left, spacings.mrTy, { lineHeight: 20, flexShrink: 1 }]}
                  >
                    {name}
                  </Text>
                  {!!isInSettings && (
                    <AnimatedPressable
                      {...bindStarIconAnimation}
                      style={[
                        spacings.mrTy,
                        {
                          transform: [{ scale: starIconAnimationStyle.scaleX as number }]
                        }
                      ]}
                      onPress={() => {
                        dappsDispatch({
                          type: 'method',
                          params: {
                            method: 'updateDapp',
                            args: [id, { favorite: !favorite }]
                          }
                        })
                      }}
                    >
                      <StarIcon
                        width={20}
                        height={20}
                        color={favorite ? theme.warningText : theme.iconPrimary}
                      />
                    </AnimatedPressable>
                  )}
                  {!!isConnected && !!isInSettings && (
                    <ConnectedIcon style={spacings.mrTy} width={20} height={20} />
                  )}
                  {!!tvl && !!isInSettings && (
                    <View
                      style={[
                        spacings.phTy,
                        flexbox.alignCenter,
                        flexbox.justifyCenter,
                        {
                          height: 20,
                          borderLeftWidth: 1,
                          borderRightWidth: 1,
                          borderColor: hexToRgba(theme.tertiaryBorder, 0.4)
                        }
                      ]}
                    >
                      <Text fontSize={12} weight="semiBold" appearance="secondaryText">
                        {formatTVL(tvl)}
                      </Text>
                    </View>
                  )}
                  {!!twitter && !!isInSettings && (
                    <AnimatedPressable
                      style={[
                        {
                          transform: [{ scale: xIconAnimationStyle.scaleX as number }]
                        }
                      ]}
                      {...bindXIconAnimation}
                      onPress={() => openInTab({ url: `https://x.com/${twitter}` })}
                    >
                      <TwitterLogo width={20} height={20} />
                    </AnimatedPressable>
                  )}
                  {!isInSettings && (
                    <View testID="manage-dapp-dropdown" style={{ zIndex: 999 }}>
                      <ManageApp
                        dapp={dapp}
                        isParentHovered={isCardHovered}
                        buttonProps={{
                          ...bindSettingsIconAnimation,
                          style: [
                            { transform: [{ scale: settingsIconAnimationStyle.scaleX as number }] }
                          ]
                        }}
                      >
                        <SettingsIcon width={21} height={21} color={theme.iconPrimary} />
                      </ManageApp>
                    </View>
                  )}
                </View>
                {blacklisted === 'BLACKLISTED' && (
                  <Badge text={t('Blacklisted')} type="error" style={spacings.mlTy} />
                )}
                {isSuspiciousHosting && (
                  <Badge
                    text={t('Suspicious hosting')}
                    type="warning"
                    tooltipText={t(
                      'This app is hosted on a shared platform commonly used for phishing. Be careful when interacting with it unless you are certain you trust it.'
                    )}
                    style={spacings.mlTy}
                  />
                )}
                {!!isTrustedByUser && (
                  <Badge
                    text={t('Trusted by you')}
                    type="warning"
                    tooltipText={t(
                      'Hosted on a shared platform commonly used for phishing, but you marked it as trusted, so we no longer warn you.'
                    )}
                    style={spacings.mlTy}
                  />
                )}
                {isFeatured && !isInSettings && (
                  <Badge
                    text={t('Featured')}
                    textStyle={{
                      color: theme.onAccent
                    }}
                    style={{
                      ...spacings.mlTy,
                      backgroundColor: theme.primaryAccent,
                      borderWidth: 0
                    }}
                  />
                )}
              </View>
              <Text
                weight="medium"
                fontSize={10}
                appearance="tertiaryText"
                numberOfLines={1}
                style={[text.left, spacings.mrTy]}
              >
                {id}
              </Text>
            </View>
          </View>

          <Text
            fontSize={12}
            appearance="secondaryText"
            numberOfLines={isInSettings ? undefined : 1}
          >
            {description}
          </Text>
        </AnimatedPressable>
      </Container>
    </View>
  )
}

export default React.memo(DappItem)
