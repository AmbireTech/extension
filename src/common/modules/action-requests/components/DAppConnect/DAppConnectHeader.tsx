import React, { FC, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'
import { getDomain } from 'tldts'

import { DappProviderRequest } from '@ambire-common/interfaces/dapp'
import { BlacklistedStatus } from '@ambire-common/interfaces/phishing'
import ErrorFilledIcon from '@common/assets/svg/ErrorFilledIcon'
import ManifestFallbackIcon from '@common/assets/svg/ManifestFallbackIcon'
import WarningFilledIcon from '@common/assets/svg/WarningFilledIcon'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import ManifestImage from '@common/components/ManifestImage'
import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import useIsDappIconHidden from '@common/hooks/useIsDappIconHidden'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING, SPACING_LG, SPACING_MD, SPACING_TY } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

import getStyles from './styles'
import TrustedIcon from './TrustedIcon'

type Props = Partial<DappProviderRequest['session']> & {
  /** Defaults to "Connection request from" */
  title?: string
  responsiveSizeMultiplier?: number
  securityCheck?: BlacklistedStatus
  isTrustedByUser?: boolean
  isScamCheckerEnabled?: boolean
  /**
   * Whether the app is part of the default Ambire app catalog (not added or connected by the user).
   * Only catalog apps get the "Verified app" badge - passing the security checks alone means
   * the app isn't known to be malicious, not that it's verified.
   */
  isInAppCatalog?: boolean
  /** Whether the site pretends to be a well-known app it is not */
  isImpersonating?: boolean
}

/** Where a badge goes: on the icon's corner, or next to the domain when there's no icon */
const getBadgePositionStyle = (isIconHidden: boolean, top: number) =>
  isIconHidden ? undefined : { position: 'absolute' as const, right: -9, top }

/**
 * Splits a hostname into its subdomain part and its root domain (e.g. "app." and "uniswap.org"),
 * so the root domain - the part a phishing site can't fake in the browser - can be shown more
 * prominently.
 * When there is no root domain (localhost, IP address, internal), the whole id is the root domain.
 */
const splitByRootDomain = (id: string) => {
  const rootDomain = getDomain(id)
  if (!rootDomain || rootDomain === id || !id.endsWith(`.${rootDomain}`)) {
    return { subdomainPrefix: '', rootDomain: id }
  }

  return { subdomainPrefix: id.slice(0, id.length - rootDomain.length), rootDomain }
}

const DAppConnectHeader: FC<Props> = ({
  id,
  icon,
  title,
  responsiveSizeMultiplier = 1,
  securityCheck,
  isTrustedByUser = false,
  isScamCheckerEnabled = true,
  isInAppCatalog,
  isImpersonating = false
}) => {
  const { t } = useTranslation()
  // Without the icon, the security badge goes next to the domain
  const isIconHidden = useIsDappIconHidden()
  const { styles, theme } = useTheme(getStyles)

  // When the checker is enabled, a user-trusted app is no longer flagged for its hosting. It still
  // shows no verified mark - the app did not pass our checks, the user simply trusts it.
  const isSuspiciousHosting =
    isScamCheckerEnabled && securityCheck === 'SUSPICIOUS_HOSTING' && !isTrustedByUser
  const isBlacklisted = isScamCheckerEnabled && securityCheck === 'BLACKLISTED'
  const hasFailedToGet = isScamCheckerEnabled && securityCheck === 'FAILED_TO_GET'
  const hasWarning = isSuspiciousHosting || hasFailedToGet || isImpersonating
  const hasVerifiedBadge = isScamCheckerEnabled && securityCheck === 'VERIFIED' && !!isInAppCatalog
  const hasIconOrBadge = !isIconHidden || hasVerifiedBadge || isBlacklisted || hasWarning

  const { subdomainPrefix, rootDomain } = useMemo(() => splitByRootDomain(id ?? ''), [id])

  const spacingsStyle = useMemo(() => {
    return {
      paddingHorizontal: SPACING_LG * responsiveSizeMultiplier,
      paddingTop: isMobile ? SPACING_LG : SPACING_MD * responsiveSizeMultiplier,
      paddingBottom: SPACING_LG * responsiveSizeMultiplier
    }
  }, [responsiveSizeMultiplier])

  return (
    <View
      style={[
        styles.contentHeader,
        {
          backgroundColor: isBlacklisted
            ? theme.errorBackground
            : hasWarning
              ? theme.warningBackground
              : theme.tertiaryBackground
        },
        spacingsStyle
      ]}
    >
      <Text
        weight="medium"
        fontSize={responsiveSizeMultiplier * 20}
        appearance="secondaryText"
        style={[
          {
            marginBottom: SPACING * responsiveSizeMultiplier
          },
          isMobile && text.center
        ]}
      >
        {title ?? t('Connection request from')}
      </Text>
      <View style={[isWeb && flexbox.directionRow, flexbox.alignCenter]}>
        {hasIconOrBadge && (
          <View
            style={[
              isWeb && (isIconHidden ? spacings.mrTy : spacings.mr),
              isMobile && spacings.mbTy
            ]}
          >
            {!isIconHidden && (
              <ManifestImage
                key={icon}
                uri={icon}
                size={responsiveSizeMultiplier * 56}
                fallback={() => (
                  <ManifestFallbackIcon
                    width={responsiveSizeMultiplier * 56}
                    height={responsiveSizeMultiplier * 56}
                  />
                )}
              />
            )}

            {hasVerifiedBadge && (
              <View
                style={getBadgePositionStyle(isIconHidden, -5)}
                dataSet={createGlobalTooltipDataSet({
                  id: `verified-${id}`,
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
                <TrustedIcon />
              </View>
            )}
            {isBlacklisted && (
              <View style={getBadgePositionStyle(isIconHidden, -4)}>
                <ErrorFilledIcon width={18} height={18} />
              </View>
            )}
            {hasWarning && (
              <View style={getBadgePositionStyle(isIconHidden, -4)}>
                <WarningFilledIcon width={18} height={18} />
              </View>
            )}
          </View>
        )}
        <View style={isWeb ? flexbox.flex1 : { flexGrow: 1 }}>
          {/* Only the domain is shown - the name is chosen by the site itself, so a phishing site
              can simply copy it. In the browser the domain can't be faked, but over WalletConnect
              it is declared by the app itself as well */}
          <Text
            fontSize={responsiveSizeMultiplier * 20}
            weight="semiBold"
            style={[
              isWeb && {
                // @ts-expect-error web-only style for wrapping long domains
                wordBreak: 'break-all'
              },
              isMobile && text.center
            ]}
          >
            {!!subdomainPrefix && (
              <Text
                fontSize={responsiveSizeMultiplier * 20}
                weight="medium"
                appearance="secondaryText"
              >
                {subdomainPrefix}
              </Text>
            )}
            {rootDomain}
          </Text>
        </View>
      </View>
    </View>
  )
}

export default React.memo(DAppConnectHeader)
