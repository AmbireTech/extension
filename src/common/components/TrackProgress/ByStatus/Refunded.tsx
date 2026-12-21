import React, { FC, useCallback, useEffect } from 'react'
import { Pressable } from 'react-native'

import OpenIcon from '@common/assets/svg/OpenIcon'
import WarningIcon from '@common/assets/svg/WarningIcon'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'

type CompletedProps = {
  title: string
  titleSecondary: string
  openExplorerText: string
  explorerLink?: string
}

const Refunded: FC<CompletedProps> = ({
  title,
  titleSecondary,
  openExplorerText,
  explorerLink
}) => {
  const { addToast } = useToast()
  const { theme } = useTheme()

  // A warning, not an error: nothing broke for the user and the money came back
  useEffect(() => {
    playHaptic('warning')
  }, [])

  const handleOpenExplorer = useCallback(async () => {
    if (!explorerLink) return
    try {
      await openInTab({ url: explorerLink })
    } catch {
      addToast('Error opening explorer', { type: 'error' })
    }
  }, [addToast, explorerLink])

  return (
    <>
      <WarningIcon style={spacings.mb3Xl} width={64} height={64} />
      <Text fontSize={20} weight="medium" style={spacings.mbTy} testID="txn-status">
        {title}
      </Text>
      <Text weight="medium" appearance="secondaryText" style={spacings.mb2Xl}>
        {titleSecondary}
      </Text>
      {!!explorerLink && (
        <Pressable
          onPress={handleOpenExplorer}
          style={[flexbox.directionRow, flexbox.alignCenter, flexbox.justifyCenter]}
        >
          <OpenIcon color={theme.primaryAccent} width={16} height={16} style={spacings.mrTy} />
          <Text
            weight="medium"
            style={{
              textDecorationLine: 'underline',
              textDecorationColor: theme.primaryAccent,
              textDecorationStyle: 'solid'
            }}
            appearance="primaryAccent"
          >
            {openExplorerText}
          </Text>
        </Pressable>
      )}
    </>
  )
}

export default Refunded
