import { formatUnits, ZeroAddress } from 'ethers'
import { nanoid } from 'nanoid'
import React, { FC, memo, useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Linking, Pressable, View } from 'react-native'

import { getCoinGeckoTokenUrl } from '@ambire-common/consts/coingecko'
import { Network } from '@ambire-common/interfaces/network'
import formatDecimals from '@ambire-common/utils/formatDecimals/formatDecimals'
import { isUnlimitedAmount } from '@ambire-common/utils/numbers/isUnlimitedAmount'
import OpenIcon from '@common/assets/svg/OpenIcon'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import HumanizerAddress from '@common/components/HumanizerAddress'
import Text from '@common/components/Text'
import TokenIcon from '@common/components/TokenIcon'
import { isMobile } from '@common/config/env'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import getExplorerLink from '@common/utils/getExplorerLink'

interface Props {
  amount: bigint
  /** Shown in place of the amount, e.g. "Unlimited" for "Unlimited USDC" */
  amountLabel?: string
  textSize?: number
  tokenInfo?: {
    decimals: number
    symbol: string
  }
  network?: Network
  address: string
  sizeMultiplierSize?: number
  marginRight: number
  chainId: bigint
  tokenIconContainerSize?: number
}

const InnerToken: FC<Props> = ({
  address,
  amount,
  amountLabel,
  textSize = 16,
  tokenInfo,
  network,
  sizeMultiplierSize = 1,
  marginRight,
  chainId,
  tokenIconContainerSize
}) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const tokenIconSize = tokenIconContainerSize
    ? Math.max(tokenIconContainerSize - 4, 0)
    : 24 * sizeMultiplierSize
  const explorerTargetUrl = useMemo(() => {
    // Exception for native tokens, they don't have a block explorer URLs
    if (address === ZeroAddress && network?.nativeAssetId)
      return getCoinGeckoTokenUrl(network.nativeAssetId)

    return getExplorerLink(network?.explorerUrl, `token/${address}`)
  }, [network, address])
  const canOpenExplorer = !!explorerTargetUrl

  const openExplorer = useCallback(async () => {
    if (!explorerTargetUrl) return

    await Linking.openURL(explorerTargetUrl)
  }, [explorerTargetUrl])

  // The largest uint256, or the largest uint160 that Permit2 uses for an unlimited approval
  const shouldDisplayUnlimitedAmount = useMemo(
    () => isUnlimitedAmount(amount) || isUnlimitedAmount(amount, 160),
    [amount]
  )

  const { formattedAmount, fullAmount } = useMemo(() => {
    if (tokenInfo?.decimals === undefined || amount === undefined) {
      return {
        formattedAmount: 0,
        fullAmount: 0
      }
    }

    const numericAmount = parseFloat(formatUnits(amount, tokenInfo.decimals))

    return {
      formattedAmount: formatDecimals(numericAmount, 'amount'),
      fullAmount: numericAmount
    }
  }, [amount, tokenInfo?.decimals])

  const shouldDisplayALotOf = useMemo(() => fullAmount >= 10_000_000_000, [fullAmount])
  // The label of the amount comes first: it is the text the descriptor chose, e.g. "Max" or "All".
  // It is translated like the app's own words, but not read as a template (`$t(…)`, `{{…}}`)
  const amountText = useMemo(() => {
    if (amountLabel) return t(amountLabel, { skipInterpolation: true })
    if (shouldDisplayUnlimitedAmount) return t('unlimited')
    if (shouldDisplayALotOf) return t('a lot of')

    return formattedAmount
  }, [amountLabel, shouldDisplayUnlimitedAmount, shouldDisplayALotOf, formattedAmount, t])
  // The label, "unlimited" and "a lot of" are much wider than a number, so downsize them on
  // mobile to leave room for the token symbol next to them
  const amountTextSize =
    isMobile && (!!amountLabel || shouldDisplayUnlimitedAmount || shouldDisplayALotOf)
      ? Math.max(textSize - 2, 10)
      : textSize
  const amountTooltipId = useMemo(
    () =>
      shouldDisplayUnlimitedAmount
        ? `${address}-unlimited-amount-${nanoid(6)}`
        : `${address}-${fullAmount}-balance-${nanoid(6)}`,
    [address, fullAmount, shouldDisplayUnlimitedAmount]
  )

  return (
    <>
      {BigInt(amount) > BigInt(0) ? (
        <Text
          fontSize={textSize}
          weight="medium"
          appearance="primaryText"
          style={{ maxWidth: '100%', ...(isMobile ? spacings.mrMi : {}) }}
        >
          <Text
            fontSize={amountTextSize}
            weight={shouldDisplayUnlimitedAmount ? undefined : 'medium'}
            appearance={
              shouldDisplayUnlimitedAmount || shouldDisplayALotOf ? 'warningText' : 'primaryText'
            }
            dataSet={createGlobalTooltipDataSet({
              id: amountTooltipId,
              content: String(fullAmount)
            })}
            style={spacings.mrMi}
          >
            {amountText}
          </Text>
          {!amountLabel &&
            !shouldDisplayUnlimitedAmount &&
            !shouldDisplayALotOf &&
            !tokenInfo?.decimals && (
              <Text
                fontSize={textSize}
                weight="medium"
                appearance="primaryText"
                style={{ maxWidth: '100%', ...spacings.mrTy }}
              >
                {t('units of')}
              </Text>
            )}
        </Text>
      ) : null}
      <Pressable
        style={{
          ...flexbox.directionRow,
          ...flexbox.alignCenter,
          marginRight,
          minWidth: 0,
          flexShrink: 1
        }}
        onPress={canOpenExplorer ? openExplorer : undefined}
        accessibilityRole={canOpenExplorer ? 'link' : undefined}
      >
        {({ hovered }: any) => (
          <>
            <TokenIcon
              width={tokenIconSize}
              height={tokenIconSize}
              withContainer={!!tokenIconContainerSize}
              containerWidth={tokenIconContainerSize}
              containerHeight={tokenIconContainerSize}
              chainId={network?.chainId}
              address={address}
              withNetworkIcon={false}
            />
            <Text
              fontSize={textSize}
              weight="medium"
              appearance="primaryText"
              underline={canOpenExplorer && hovered}
              // Truncating is possible only for the symbol, because the fallback
              // renders a nested view, which numberOfLines can't clamp
              numberOfLines={tokenInfo?.symbol ? 1 : undefined}
              style={[spacings.mlMi, { flexShrink: 1 }]}
            >
              {tokenInfo?.symbol || (
                <HumanizerAddress
                  chainId={chainId}
                  fontSize={textSize}
                  address={address}
                  hideLogo
                  isToken
                />
              )}
            </Text>
            {/* On mobile the icon clutters the rows and the whole value is tappable anyway */}
            {canOpenExplorer && !isMobile && (
              <View style={[{ marginLeft: 2, marginTop: -8 }, flexbox.center]}>
                <OpenIcon
                  color={hovered ? theme.primaryText : theme.secondaryText}
                  width={11}
                  height={11}
                />
              </View>
            )}
          </>
        )}
      </Pressable>
    </>
  )
}

export default memo(InnerToken)
