import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { View, ViewProps } from 'react-native'

import { Key } from '@ambire-common/interfaces/keystore'
import CheckCircleIcon from '@common/assets/svg/CheckCircleIcon'
import NoEntryIcon from '@common/assets/svg/NoEntryIcon/NoEntryIcon'
import Text from '@common/components/Text'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useSafeApiSetting from '@common/hooks/useSafeApiSetting'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { default as flexbox } from '@common/styles/utils/flexbox'

import ButtonWithLoader from '../ButtonWithLoader/ButtonWithLoader'
import getStyles from './styles'

const SAFE_GLOBAL_STALL_WARNING_DELAY_MS = 5000

const SafeGlobalLagWarning = React.memo(function SafeGlobalLagWarning() {
  const { t } = useTranslation()
  const [isVisible, setIsVisible] = useState(false)
  // Nothing is sent to Safe Global while the user opted out of the Safe API
  const { isSafeApiEnabled } = useSafeApiSetting()

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setIsVisible(true)
    }, SAFE_GLOBAL_STALL_WARNING_DELAY_MS)

    return () => clearTimeout(timeoutId)
  }, [])

  if (!isVisible || !isSafeApiEnabled) return null

  return (
    <Text type="caption" appearance="warningText" style={[spacings.mtMi, spacings.phMi]}>
      {t('Sending to Safe Global is taking longer than usual. Please wait.')}
    </Text>
  )
})

interface Props {
  children?: any
  style?: ViewProps['style']
  isDisabled?: boolean
  hasSigned?: boolean
  isSignLoading?: boolean
  addr: Key['addr']
  type: Key['type']
  onSign?: (signingKeyAddr: Key['addr'], _chosenSigningKeyType: Key['type']) => void
  /** Shows the Sign button, but it can't be pressed */
  isSignDisabled?: boolean
  shouldSignAndClose?: boolean
  /** Replaces the Sign label, e.g. for owners that approve onchain instead of signing */
  signButtonText?: string
}

const SafeKeyWrapper = ({
  children,
  style,
  isDisabled,
  hasSigned,
  isSignLoading,
  onSign,
  isSignDisabled,
  addr,
  type,
  shouldSignAndClose,
  signButtonText
}: Props) => {
  const { theme, styles } = useTheme(getStyles)
  const { t } = useTranslation()
  const { isCompactLayout: withMobileLayout } = useCompactLayout()

  return (
    <View style={style}>
      <View style={[flexbox.directionRow, flexbox.alignCenter, isDisabled && { opacity: 0.6 }]}>
        <View style={[flexbox.flex1, { minWidth: 0 }]}>{children}</View>
        {hasSigned && (
          <CheckCircleIcon color={theme.success300} style={styles.icon} width={18} height={18} />
        )}
        {!isDisabled && !hasSigned && !!onSign && (
          <ButtonWithLoader
            type="primary"
            isLoading={isSignLoading}
            disabled={isSignDisabled}
            text={signButtonText || t(shouldSignAndClose ? 'Sign & Close' : 'Sign')}
            onPress={() => onSign(addr, type)}
            size="tiny"
            style={[styles.icon, { minWidth: 60 }, withMobileLayout && { height: 40 }]}
          />
        )}
        {isDisabled && !hasSigned && <NoEntryIcon width={18} height={18} style={styles.icon} />}
      </View>
      {/* An onchain approval (signButtonText) is being prepared here, not sent to Safe Global */}
      {isSignLoading && !signButtonText && <SafeGlobalLagWarning />}
    </View>
  )
}

export default React.memo(SafeKeyWrapper)
