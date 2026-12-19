import { FC } from 'react'
import { View, ViewStyle } from 'react-native'

import CopyIcon from '@common/assets/svg/CopyIcon'
import OpenIcon from '@common/assets/svg/OpenIcon'
import Button from '@common/components/Button'
import FooterGlassView from '@common/components/FooterGlassView'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import { isBenzin, isMobile, isWeb } from '@common/config/env'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useTheme from '@common/hooks/useTheme'
import useWindowSize from '@common/hooks/useWindowSize'
import { EXPLORER_LINKS_DISABLED_TOOLTIP } from '@common/modules/settings/components/TransactionHistory/SubmittedTransactionSummary/constants'
import spacings, { SPACING, SPACING_TY } from '@common/styles/spacings'
import { isExtension } from '@web/constants/browserapi'

const useIsCompactBenzinButtonsLayout = () => {
  const { maxWidthSize } = useWindowSize()
  const { isNarrowWebLayout } = useCompactLayout()

  // Standalone Benzin website uses viewport width only; extension uses the shared side-panel rule.
  return (isBenzin && !maxWidthSize('m')) || (isExtension && isNarrowWebLayout)
}

const getButtonSize = (isCompactLayout: boolean) => {
  if (isMobile || isCompactLayout) return 'regular'

  return 'large'
}

interface Props {
  handleCopyText: () => void
  handleOpenExplorer: () => void
  style?: ViewStyle
  showCopyBtn: boolean
  showOpenExplorerBtn: boolean
  disableOpenExplorerBtn?: boolean
  /** Space below the button, on mobile only by default. Off when it is the last in a footer */
  hasBottomSpacing?: boolean
}

const OpenExplorerButton: FC<
  Pick<Props, 'handleOpenExplorer' | 'disableOpenExplorerBtn' | 'hasBottomSpacing'>
> = ({ handleOpenExplorer, disableOpenExplorerBtn, hasBottomSpacing = isMobile }) => {
  const { theme } = useTheme()
  const isCompactLayout = useIsCompactBenzinButtonsLayout()
  // A narrow extension view lays its footer out as on mobile, where both actions are secondary
  const isMobileLike = isExtension && isCompactLayout

  const button = (
    <Button
      type={isExtension && !isMobileLike ? 'outline' : 'secondary'}
      onPress={handleOpenExplorer}
      text="Open explorer"
      childrenPosition="left"
      hasBottomSpacing={hasBottomSpacing}
      size={getButtonSize(isCompactLayout)}
      disabled={disableOpenExplorerBtn}
      style={
        isWeb
          ? {
              ...spacings.phTy,
              ...(isCompactLayout
                ? { flex: 1, minWidth: 0, width: '100%' }
                : { width: 170, marginRight: SPACING }),
              ...(!isMobileLike && { borderWidth: 2 })
            }
          : undefined
      }
    >
      <OpenIcon width={20} height={20} color={theme.primaryText} />
    </Button>
  )

  if (!disableOpenExplorerBtn || !isWeb) return button

  return (
    <View
      dataSet={createGlobalTooltipDataSet({
        id: 'benzin-open-explorer-disabled',
        content: EXPLORER_LINKS_DISABLED_TOOLTIP
      })}
    >
      {button}
    </View>
  )
}

const CopyButton: FC<Pick<Props, 'handleCopyText' | 'hasBottomSpacing'>> = ({
  handleCopyText,
  hasBottomSpacing = isMobile
}) => {
  const isCompactLayout = useIsCompactBenzinButtonsLayout()

  return (
    <Button
      style={
        isWeb
          ? {
              ...(isCompactLayout ? { flex: 1, minWidth: 0, width: '100%' } : { width: 150 }),
              ...spacings.phTy,
              marginTop: isCompactLayout && isBenzin ? SPACING_TY : 0
            }
          : undefined
      }
      onPress={handleCopyText}
      text="Copy link"
      hasBottomSpacing={hasBottomSpacing}
      type={isExtension || isMobile ? 'secondary' : 'primary'}
      childrenPosition="left"
      size={getButtonSize(isCompactLayout)}
    >
      <CopyIcon width={20} height={20} />
    </Button>
  )
}

const Buttons: FC<Props> = ({
  handleCopyText,
  handleOpenExplorer,
  disableOpenExplorerBtn,
  showCopyBtn,
  showOpenExplorerBtn
}) => {
  const isCompactLayout = useIsCompactBenzinButtonsLayout()

  return (
    <FooterGlassView
      absolute={false}
      style={spacings.mb}
      innerContainerStyle={{
        ...(isCompactLayout
          ? { width: '100%', flexDirection: 'column', alignItems: 'stretch' }
          : { flexDirection: 'row' })
      }}
    >
      {showOpenExplorerBtn && (
        <OpenExplorerButton
          handleOpenExplorer={handleOpenExplorer}
          disableOpenExplorerBtn={disableOpenExplorerBtn}
        />
      )}
      {showCopyBtn && <CopyButton handleCopyText={handleCopyText} />}
    </FooterGlassView>
  )
}

export { CopyButton, OpenExplorerButton }

export default Buttons
