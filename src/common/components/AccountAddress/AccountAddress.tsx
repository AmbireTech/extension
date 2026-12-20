import React, { FC, memo, useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { View, ViewStyle } from 'react-native'

import { getTimeAgo } from '@ambire-common/services/validations/validate'
import EnsLogo from '@common/assets/svg/EnsLogo'
import ReceiveIcon from '@common/assets/svg/ReceiveIcon'
import PlainAddress from '@common/components/AccountAddress/PlainAddress'
import PlainAddressWithCopy from '@common/components/AccountAddress/PlainAddressWithCopy'
import DomainBadge from '@common/components/Avatar/DomainBadge'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import IconButton, { IconButtonSize, IconButtonSurface } from '@common/components/IconButton'
import Text, { TextType } from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useNavigation from '@common/hooks/useNavigation'
import useReverseLookup from '@common/hooks/useReverseLookup'
import useTheme from '@common/hooks/useTheme'
import { WEB_ROUTES } from '@common/modules/router/constants/common'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

interface Props extends Omit<ReturnType<typeof useReverseLookup>, 'updatedAt' | 'isFetched'> {
  // Optional so callers that don't run a reverse lookup (e.g. receive screens) can omit them.
  // The "no ENS data" icon only shows when `isFetched` is explicitly false.
  updatedAt?: number
  isFetched?: boolean
  address: string
  plainAddressMaxLength?: number
  addressHighlight?: {
    prefix: number
    suffix: number
    color: 'errorText'
    differingFrom?: string
  }
  withCopy?: boolean
  /** The text type of the name and the address. Defaults to `caption`, the address line under a name */
  textType?: TextType
  containerStyle?: ViewStyle
  withReceive?: boolean
  withWrap?: boolean
  withUpdateEnsInTooltip?: boolean
  /** A list search, whose match at the start or the end of the address is shown in bold */
  searchToHighlight?: string
}

export const ReceiveButton = memo(function ReceiveButton({
  address,
  size = 'small',
  surface
}: {
  address: string
  size?: IconButtonSize
  surface?: IconButtonSurface
}) {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { navigate } = useNavigation()

  const handleReceive = useCallback(async () => {
    navigate(WEB_ROUTES.receive, { state: { address } })
  }, [navigate, address])

  const iconSize = size === 'large' ? 20 : 16

  return (
    <IconButton
      size={size}
      surface={surface}
      onPress={handleReceive}
      accessibilityLabel={t('Receive')}
      style={spacings.mlTy}
      icon={<ReceiveIcon width={iconSize} height={iconSize} color={theme.secondaryText} />}
    />
  )
})

const AccountAddress: FC<Props> = ({
  isLoading,
  name,
  type,
  updatedAt,
  isFetched,
  address,
  plainAddressMaxLength = 42,
  addressHighlight,
  withCopy = true,
  textType = 'caption',
  containerStyle = {},
  withReceive = false,
  withWrap = false,
  withUpdateEnsInTooltip = false,
  searchToHighlight
}) => {
  const { isNarrowWebLayout } = useCompactLayout()
  const { t } = useTranslation()
  const { theme } = useTheme()
  // If highlight is required, prioritize showing it over domain resolving/name UI so the highlight stays visible.
  const effectiveIsLoading = isLoading && !addressHighlight
  const showResolvedName = !!name && !addressHighlight
  // Reverse lookup never ran for this address (e.g. lists use the `never` privacy mode and serve from cache only)
  const showNoEnsData = isFetched === false && !effectiveIsLoading && !addressHighlight
  // It's okay to use Date.now() here because we don't have to sync the time
  // (the user won't stay on this screen for long enough for the time to change significantly)
  // eslint-disable-next-line react-hooks/purity
  const isEnsOlderThanOneDay = updatedAt ? Date.now() - updatedAt > 24 * 60 * 60 * 1000 : false

  const shouldShowFullAddressOnWeb =
    !isNarrowWebLayout &&
    isWeb &&
    plainAddressMaxLength >= 42 &&
    !showResolvedName &&
    !effectiveIsLoading &&
    !showNoEnsData

  const nameTooltipContent = useMemo(() => {
    if (!name) return ''
    if (!updatedAt) return name

    return `${name} (${t('Updated {{timeAgo}}', { timeAgo: getTimeAgo(new Date(updatedAt)) })})`
  }, [name, updatedAt, t])

  // Shortened further next to a resolved name in a narrow view, so the name isn't the part
  // that gets truncated. Shared by the address with and without a copy button
  const webMaxLength = showResolvedName && isNarrowWebLayout ? 10 : 16

  // On mobile, and in a narrow view, the address takes most of the row width,
  // but when a resolved name is displayed next to it, keep it short so the name isn't
  // truncated (shortened further in a narrow view, where space is tighter)
  const getWithCopyMaxLength = () => {
    if (addressHighlight || withWrap) return 42
    if (!isMobile) return webMaxLength

    return showResolvedName ? 13 : 42
  }

  return (
    <View
      style={[
        { flexShrink: 1, minWidth: 0, maxWidth: '100%' },
        shouldShowFullAddressOnWeb && { width: '100%', alignSelf: 'stretch' },
        containerStyle
      ]}
      testID="address"
    >
      {showResolvedName || effectiveIsLoading || showNoEnsData ? (
        <View
          style={[
            flexbox.directionRow,
            flexbox.alignCenter,
            withWrap ? flexbox.wrap : { flexShrink: 1, minWidth: 0, maxWidth: '100%' }
          ]}
        >
          {showResolvedName ? (
            <>
              <DomainBadge
                name={name}
                type={type}
                color={isEnsOlderThanOneDay ? theme.iconPrimary : undefined}
              />
              <Text
                type={textType}
                weight="semiBold"
                appearance={isEnsOlderThanOneDay ? 'secondaryText' : 'primaryAccent'}
                numberOfLines={1}
                style={[spacings.mrMi, { flexShrink: 1, minWidth: 0 }]}
                dataSet={createGlobalTooltipDataSet({
                  id: `account-address-resolved-name-${address}`,
                  content: nameTooltipContent
                })}
              >
                {name}
              </Text>
            </>
          ) : effectiveIsLoading ? (
            <Text type="caption" appearance="secondaryText">
              {t('Resolving domain...')}
            </Text>
          ) : showNoEnsData ? (
            <View
              style={{ zIndex: 2, ...spacings.mrMi }}
              dataSet={createGlobalTooltipDataSet({
                id: `account-address-no-ens-${address}`,
                content: t(
                  `No ENS data.${withUpdateEnsInTooltip ? ' Select the account to update' : ''}`
                )
              })}
            >
              <EnsLogo width={16} height={16} color={theme.iconPrimary} state="none" />
            </View>
          ) : null}
          {withCopy ? (
            <>
              <PlainAddressWithCopy
                maxLength={getWithCopyMaxLength()}
                address={address}
                textType={textType}
                withWrap={withWrap}
                highlight={addressHighlight}
                searchToHighlight={searchToHighlight}
              >
                {withReceive && <ReceiveButton address={address} />}
              </PlainAddressWithCopy>
            </>
          ) : (
            <>
              <PlainAddress
                maxLength={isMobile ? 13 : webMaxLength}
                address={address}
                // A shortened address already hides its middle, so letting it shrink would add a
                // trailing ellipsis on top of that and hide the suffix. On a narrow view
                // the resolved name next to it gives way instead.
                style={{ ...spacings.mlMi, ...(isNarrowWebLayout ? { flexShrink: 0 } : {}) }}
                textType={textType}
                withWrap={withWrap}
                highlight={addressHighlight}
                searchToHighlight={searchToHighlight}
              />
              {withReceive && <ReceiveButton address={address} />}
            </>
          )}
        </View>
      ) : withCopy ? (
        <>
          <PlainAddressWithCopy
            maxLength={plainAddressMaxLength}
            address={address}
            hideParentheses
            textType={textType}
            withWrap={withWrap}
            highlight={addressHighlight}
            searchToHighlight={searchToHighlight}
          >
            {withReceive && <ReceiveButton address={address} />}
          </PlainAddressWithCopy>
        </>
      ) : (
        <View style={[flexbox.directionRow]}>
          <PlainAddress
            maxLength={plainAddressMaxLength}
            address={address}
            hideParentheses
            textType={textType}
            withWrap={withWrap}
            highlight={addressHighlight}
            searchToHighlight={searchToHighlight}
          />
          {withReceive && <ReceiveButton address={address} />}
        </View>
      )}
    </View>
  )
}

export default memo(AccountAddress)
