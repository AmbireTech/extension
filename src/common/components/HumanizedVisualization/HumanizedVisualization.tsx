import { memo, useMemo } from 'react'
import { StyleProp, View } from 'react-native'

import ManifestImage from '@common/components/ManifestImage'
import useIsDappIconHidden from '@common/hooks/useIsDappIconHidden'
import { ICON_TEXT_GAP, SPACING_TY } from '@common/styles/spacings'
import { getIconTileRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import StructuredVisualization from './StructuredVisualization/StructuredVisualization'
import { EditApprovalCallInfo } from './StructuredVisualization/interfaces'

import type { TextType, TextWeight } from '@common/components/Text'

import type { FC } from 'react'
import type { ViewStyle } from 'react-native'

import type {
  HumanizerStructuredVisualization,
  IrCall
} from '@ambire-common/libs/humanizer/interfaces'

interface Props {
  /** The visualization of a call or a message */
  data: HumanizerStructuredVisualization | undefined
  sizeMultiplierSize?: number
  /** The text type of the values and the parts. Defaults to `rowTitle` */
  textType?: TextType
  chainId: bigint
  type?: 'history' | 'benzin' | 'default'
  testID?: string
  hasPadding?: boolean
  imageSize?: number
  style?: StyleProp<ViewStyle>
  mode?: 'summary' | 'description'
  showDescriptionTitle?: boolean
  titleTextType?: TextType
  labelTextType?: TextType
  labelWeight?: TextWeight
  hideNestedRows?: boolean
  hideMobileTitle?: boolean
  isTransactionSummaryLayout?: boolean
  transactionSummarySection?: 'all' | 'title' | 'rows'
  hasTransactionSummaryHeaderRightControl?: boolean
  disableFlex?: boolean
  inlineDappIcon?: boolean
  dappIconSize?: number
  dapp?: IrCall['dapp']
  editApprovalCallInfo?: EditApprovalCallInfo
}

const HumanizedVisualization: FC<Props> = ({
  data: visualization,
  editApprovalCallInfo,
  sizeMultiplierSize = 1,
  textType = 'rowTitle',
  chainId,
  type = 'default',
  testID,
  hasPadding = true,
  imageSize = 36,
  style,
  mode = 'summary',
  showDescriptionTitle = false,
  titleTextType,
  labelTextType,
  labelWeight,
  hideNestedRows = false,
  hideMobileTitle = false,
  isTransactionSummaryLayout = false,
  transactionSummarySection = 'all',
  hasTransactionSummaryHeaderRightControl = false,
  disableFlex = false,
  inlineDappIcon = false,
  dappIconSize = 24 * sizeMultiplierSize,
  dapp
}) => {
  // The gap to the expand icon next to it, the same at every text size
  const horizontalPadding = hasPadding ? ICON_TEXT_GAP : 0
  const isDappIconHidden = useIsDappIconHidden()
  // The icon of the app that made the request, see `useIsDappIconHidden`
  const dappIcon = (!isDappIconHidden && dapp?.icon) || undefined
  // A visualization with rows shows the icon of its own dapp, so the one of the call is only
  // added to a line of parts
  const shouldShowDappIcon = !!dappIcon && !!visualization && !visualization.fields.length
  const dappIconVisualization = useMemo(
    () =>
      shouldShowDappIcon ? (
        <ManifestImage
          uri={dappIcon}
          containerStyle={{
            marginLeft: inlineDappIcon ? 0 : SPACING_TY * sizeMultiplierSize,
            // When the content has padding its own left margin already separates it
            // from the icon, so adding a right margin here would double the gap
            marginRight: horizontalPadding ? 0 : SPACING_TY * sizeMultiplierSize,
            borderRadius: getIconTileRadius(dappIconSize)
          }}
          size={dappIconSize}
          skeletonAppearance="secondaryBackground"
          imageStyle={{
            borderRadius: getIconTileRadius(dappIconSize),
            backgroundColor: 'transparent'
          }}
          hideOnError
        />
      ) : null,
    [
      dappIcon,
      dappIconSize,
      horizontalPadding,
      inlineDappIcon,
      shouldShowDappIcon,
      sizeMultiplierSize
    ]
  )

  return (
    <>
      {!inlineDappIcon && dappIconVisualization}
      <View
        testID={testID}
        style={[
          !disableFlex && flexbox.flex1,
          flexbox.directionRow,
          flexbox.alignCenter,
          flexbox.wrap,
          { marginHorizontal: horizontalPadding },
          style
        ]}
      >
        {inlineDappIcon && dappIconVisualization}
        {!!visualization && (
          <StructuredVisualization
            item={visualization}
            chainId={chainId}
            sizeMultiplierSize={sizeMultiplierSize}
            textType={textType}
            type={type}
            imageSize={imageSize}
            mode={mode}
            showDescriptionTitle={showDescriptionTitle}
            titleTextType={titleTextType}
            labelTextType={labelTextType}
            labelWeight={labelWeight}
            editApprovalCallInfo={editApprovalCallInfo}
            hideNestedRows={hideNestedRows}
            hideMobileSummaryTitle={hideMobileTitle}
            isTransactionSummaryLayout={isTransactionSummaryLayout}
            transactionSummarySection={transactionSummarySection}
            hasTransactionSummaryHeaderRightControl={hasTransactionSummaryHeaderRightControl}
            dappIconSize={dappIconSize}
          />
        )}
      </View>
    </>
  )
}

export default memo(HumanizedVisualization)
