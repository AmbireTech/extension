import { memo } from 'react'
import { StyleProp, View, ViewStyle } from 'react-native'

import HumanizedVisualization, {
  shouldUseDetailedLayout
} from '@common/components/HumanizedVisualization'
import { TEXT_TYPES } from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import FallbackVisualization from '@common/modules/sign-account-op/components/TransactionSummary/FallbackVisualization'
import { sizeMultiplier } from '@common/modules/sign-account-op/components/TransactionSummary/sizeMultiplier'
import spacings from '@common/styles/spacings'

import getStyles from './styles'

import type { IrCall } from '@ambire-common/libs/humanizer/interfaces'
import type { TextType, TextWeight } from '@common/components/Text'
interface Props {
  humanization: IrCall[]
  chainId: bigint
  /** The base text type of the visualization. The titles are one type bigger. */
  textType?: TextType
  /** The text type of the title of a call. Defaults to `textType`. */
  titleTextType?: TextType
  /** The text type of the row labels of a call. Defaults to `textType`. */
  labelTextType?: TextType
  labelWeight?: TextWeight
  /** Style applied to the frame of every call, on top of the default one. */
  itemStyle?: StyleProp<ViewStyle>
}

const visualizationStyle = { width: '100%', minWidth: 0 } as const
const dappIconSize = 24 * sizeMultiplier.md

const CompactHumanizedCalls = ({
  humanization,
  chainId,
  textType = 'caption',
  titleTextType,
  labelTextType,
  labelWeight,
  itemStyle
}: Props) => {
  const { styles } = useTheme(getStyles)

  return humanization.map((call, index) => {
    const visualization = call.fullVisualization
    const hasRows = !!visualization?.fields.length
    const hasVisualization = !!visualization?.intent.length || hasRows
    const isDetailedLayout = !!visualization && hasRows && shouldUseDetailedLayout(visualization)

    return (
      <View
        key={call.id}
        style={[
          styles.item,
          spacings.phTy,
          spacings.pvTy,
          itemStyle,
          index !== humanization.length - 1 && spacings.mbTy
        ]}
      >
        {hasVisualization ? (
          <HumanizedVisualization
            data={visualization}
            chainId={chainId}
            sizeMultiplierSize={0.5}
            textType={textType}
            imageSize={TEXT_TYPES[textType].fontSize}
            hasPadding={false}
            mode={isDetailedLayout ? 'description' : 'summary'}
            showDescriptionTitle={isDetailedLayout}
            titleTextType={titleTextType}
            labelTextType={labelTextType}
            labelWeight={labelWeight}
            isTransactionSummaryLayout={hasRows && !isDetailedLayout}
            disableFlex
            inlineDappIcon
            dappIconSize={dappIconSize}
            style={visualizationStyle}
            dapp={call.dapp}
          />
        ) : (
          <FallbackVisualization call={call} textType={textType} hasPadding={false} />
        )}
      </View>
    )
  })
}

export default memo(CompactHumanizedCalls)
