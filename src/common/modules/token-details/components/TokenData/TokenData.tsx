import { FC, memo, ReactNode, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'

import { isNative } from '@ambire-common/libs/portfolio/helpers'
import formatDecimals from '@ambire-common/utils/formatDecimals/formatDecimals'
import shortenAddress from '@ambire-common/utils/shortenAddress'
import OpenIcon from '@common/assets/svg/OpenIcon'
import CopyText from '@common/components/CopyText'
import NetworkIcon from '@common/components/NetworkIcon'
import Text from '@common/components/Text'
import useController from '@common/hooks/useController'
import useHover, { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import { BUTTON_HEIGHT } from '@common/components/Button'
import spacings from '@common/styles/spacings'
import { BORDER_RADIUS_CARD, getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'

import TokenDetailsTitle from '../Title'

import type { TokenResult } from '@ambire-common/libs/portfolio'

import type { NetworksController } from '@ambire-common/controllers/networks/networks'
import getExplorerLink from '@common/utils/getExplorerLink'

const selectNetworks = (state: NetworksController) => state.networks
type Props = {
  token: TokenResult
  /** More rows, shown in the same card after the token's own. */
  children?: ReactNode
  /** Hides the contract address, e.g. for a Privacy Pools token, whose About is about its pool. */
  hideContractAddress?: boolean
}

type Row = {
  id?: 'chain' | 'address'
  label: string
  value: string | number | bigint
}

const Label = memo(({ label }: { label: string }) => {
  return (
    <Text
      weight="medium"
      fontSize={14}
      appearance="secondaryText"
      numberOfLines={1}
      ellipsizeMode="tail"
    >
      {label}
    </Text>
  )
})

const Row = memo(
  ({
    label,
    value,
    id,
    isLast,
    chainId
  }: Row & {
    isLast: boolean
    chainId: bigint
  }) => {
    const networks = useController('NetworksController', selectNetworks).state
    const networkData = networks.find((net) => net.chainId === chainId)
    const tokenExplorerLink =
      id === 'address' ? getExplorerLink(networkData?.explorerUrl, `token/${value}`) : null
    const [bindOpenAnim, openAnimStyle] = useHover({ preset: 'opacityInverted' })

    const valueFormatted = useMemo(() => {
      if (id === 'chain') {
        return networkData?.name || value.toString()
      }

      if (id === 'address') {
        return shortenAddress(value.toString(), 13)
      }

      return value.toString()
    }, [id, value, networkData?.name])

    return (
      <View style={[flexbox.directionRow, flexbox.justifySpaceBetween, !isLast && spacings.mbSm]}>
        <Label label={label} />

        <View style={[flexbox.directionRow, flexbox.alignCenter]}>
          {id === 'chain' && <NetworkIcon id={value.toString()} size={20} style={spacings.mrTy} />}
          <Label label={valueFormatted} />
          {id === 'address' && (
            <>
              {!!tokenExplorerLink && (
                <AnimatedPressable
                  {...bindOpenAnim}
                  style={[openAnimStyle, spacings.mlTy]}
                  onPress={async () => {
                    await openInTab({ url: tokenExplorerLink })
                  }}
                >
                  <OpenIcon width={20} height={20} />
                </AnimatedPressable>
              )}
              <CopyText iconSize={20} text={value.toString()} style={spacings.mlMi} />
            </>
          )}
        </View>
      </View>
    )
  }
)

const TokenData: FC<Props> = ({ token, hideContractAddress, children }) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const [bindWebsiteAnim, websiteAnimStyle] = useCustomHover({
    property: 'backgroundColor',
    values: { from: theme.secondaryBackground, to: theme.tertiaryBackground }
  })
  const website = token.meta?.website

  const rows: Row[] = useMemo(() => {
    const usdMarketData = token.marketDataIn[0]

    return [
      {
        id: 'chain',
        label: t('Chain'),
        value: token.chainId
      },
      !isNative(token) &&
        !hideContractAddress && {
          id: 'address',
          label: t('Contract address'),
          value: token.address
        },
      typeof usdMarketData?.marketCap === 'number' && {
        label: t('Market cap'),
        value: `${formatDecimals(usdMarketData.marketCap, 'value')}`
      },
      typeof usdMarketData?.totalSupply === 'number' && {
        label: t('Total supply'),
        value: `${formatDecimals(usdMarketData.totalSupply, 'amount')}`
      },
      typeof usdMarketData?.fullyDilutedValuation === 'number' && {
        label: t('Fully diluted valuation'),
        value: `${formatDecimals(usdMarketData.fullyDilutedValuation, 'value')}`
      },
      typeof usdMarketData?.volume24h === 'number' && {
        label: t('Volume (24h)'),
        value: `${formatDecimals(usdMarketData.volume24h, 'value')}`
      }
    ].filter(Boolean) as Row[]
  }, [token, hideContractAddress, t])

  return (
    <>
      <TokenDetailsTitle title={t('About')} />
      <View
        style={[
          spacings.phSm,
          spacings.pv,
          !!token.meta?.website && spacings.mbTy,
          {
            backgroundColor: theme.secondaryBackground,
            borderRadius: BORDER_RADIUS_CARD
          }
        ]}
      >
        {rows.map((row, index) => (
          <Row
            key={row.id || row.label}
            {...row}
            isLast={index === rows.length - 1 && !children}
            chainId={token.chainId}
          />
        ))}
        {children}
      </View>
      {!!website && (
        <AnimatedPressable
          {...bindWebsiteAnim}
          onPress={() => openInTab({ url: website })}
          style={[
            flexbox.directionRow,
            flexbox.alignCenter,
            spacings.phSm,
            spacings.mbTy,
            { height: BUTTON_HEIGHT, borderRadius: getPillRadius(BUTTON_HEIGHT) },
            websiteAnimStyle
          ]}
        >
          <Text fontSize={14} weight="medium" appearance="secondaryText">
            {t('Website')}
          </Text>
          <View
            style={[
              flexbox.directionRow,
              flexbox.alignCenter,
              flexbox.flex1,
              flexbox.justifyEnd,
              spacings.mlXl
            ]}
          >
            <Label label={website} />
            <View style={spacings.mlTy}>
              <OpenIcon />
            </View>
          </View>
        </AnimatedPressable>
      )}
    </>
  )
}

export default memo(TokenData)
