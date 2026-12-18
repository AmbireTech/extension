import { BlurTargetView, BlurView } from 'expo-blur'
import React, { FC, useCallback, useMemo, useRef } from 'react'
import { StyleSheet, View } from 'react-native'

import CopyIcon from '@common/assets/svg/CopyIcon'
import EyeSlashIcon from '@common/assets/svg/EyeSlashIcon'
import EyeIcon from '@common/assets/svg/EyeIcon'
import Alert from '@common/components/Alert'
import Button from '@common/components/Button'
import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import { THEME_TYPES } from '@common/styles/themeConfig'
import { BORDER_RADIUS_PRIMARY } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { setStringAsync } from '@common/utils/clipboard'

import getStyles from './styles'

// Dummy value shown blurred before the real key is revealed, so the box doesn't look empty
const PLACEHOLDER_PRIVATE_KEY = `0x${'0123456789abcdef'.repeat(4)}`

// The buttons are small on web and full height on mobile
const BUTTON_ICON_SIZE = isWeb ? 16 : 20

interface Props {
  privateKey: string | null
  blurred: boolean
  setBlurred: React.Dispatch<React.SetStateAction<boolean>>
  openConfirmPassword: () => void
}

const PrivateKeyExport: FC<Props> = ({ privateKey, blurred, setBlurred, openConfirmPassword }) => {
  const { t } = useTranslation()

  const { theme, themeType, styles } = useTheme(getStyles)
  const blurTargetRef = useRef<View>(null)
  const { addToast } = useToast()

  const visibilityButtonText = useMemo(() => {
    if (!privateKey) return t('Reveal key')

    return blurred ? t('Show key') : t('Hide key')
  }, [blurred, privateKey, t])

  const handleCopyText = useCallback(async () => {
    if (!privateKey) return
    try {
      await setStringAsync(privateKey)
    } catch {
      addToast('Error copying to clipboard', { type: 'error' })
    }
    addToast('Private key copied to clipboard!')
  }, [addToast, privateKey])

  const toggleKeyVisibility = useCallback(async () => {
    if (!privateKey) {
      openConfirmPassword()
      return
    }

    setBlurred((prev) => !prev)
  }, [openConfirmPassword, setBlurred, privateKey])

  return (
    <>
      <View style={[flexbox.flex1, isMobile && spacings.mb]}>
        <View
          testID="private-key-blur-container"
          style={[
            blurred ? styles.blurred : styles.notBlurred,
            {
              borderRadius: BORDER_RADIUS_PRIMARY,
              overflow: 'hidden'
            }
          ]}
        >
          {/* Fills the box, so the Android BlurView has the whole area to blur */}
          <BlurTargetView
            ref={blurTargetRef}
            style={[spacings.pvMd, spacings.phMd, { backgroundColor: theme.secondaryBackground }]}
          >
            <Text testID="private-key-value" fontSize={14} color={theme.secondaryText}>
              {/* Before the key is revealed, render a dummy hex so the blur (CSS filter on web,
                  BlurView on native) has something to obscure instead of showing a flat solid box */}
              {privateKey || PLACEHOLDER_PRIVATE_KEY}
            </Text>
          </BlurTargetView>
          {/* On native `filter: blur()` is a no-op (web-only CSS), so overlay a real BlurView to hide the key */}
          {isMobile && blurred && (
            <BlurView
              intensity={12}
              // Android renders a barely visible tint instead of a blur unless this
              // method is on and pointed at the content, leaving the phrase readable
              blurMethod="dimezisBlurView"
              blurTarget={blurTargetRef}
              blurReductionFactor={1}
              tint={themeType === THEME_TYPES.DARK ? 'dark' : 'light'}
              style={StyleSheet.absoluteFill}
            />
          )}
        </View>
        <View
          style={[
            flexbox.directionRow,
            isWeb && flexbox.alignCenter,
            isWeb && flexbox.justifySpaceBetween,
            isWeb ? spacings.mtTy : spacings.mtSm
          ]}
        >
          {((isMobile && privateKey) || isWeb) && (
            <>
              <View style={[isMobile && { flex: 1 }, { opacity: privateKey ? 1 : 0 }]}>
                <Button
                  testID="copy-private-key-button"
                  onPress={handleCopyText}
                  hasBottomSpacing={false}
                  type={isWeb ? 'ghost' : 'outline'}
                  size={isWeb ? 'small' : 'regular'}
                  text={t('Copy key')}
                  // @ts-ignore react-native-web supports `cursor`, but it's missing from React Native StyleProp<ViewStyle> types
                  style={isWeb && { cursor: !privateKey ? 'default' : 'pointer' }}
                >
                  <CopyIcon
                    width={BUTTON_ICON_SIZE}
                    height={BUTTON_ICON_SIZE}
                    color={theme.iconPrimary}
                  />
                </Button>
              </View>
              {isMobile && <View style={{ width: SPACING_SM }} />}
            </>
          )}
          <View style={isMobile && flexbox.flex1}>
            <Button
              testID="reveal-private-key-button"
              onPress={toggleKeyVisibility}
              hasBottomSpacing={false}
              type={isWeb ? 'ghost' : 'outline'}
              size={isWeb ? 'small' : 'regular'}
              text={visibilityButtonText}
            >
              {blurred ? (
                <EyeIcon
                  color={theme.iconPrimary}
                  width={BUTTON_ICON_SIZE}
                  height={BUTTON_ICON_SIZE}
                />
              ) : (
                <EyeSlashIcon
                  color={theme.iconPrimary}
                  width={BUTTON_ICON_SIZE}
                  height={BUTTON_ICON_SIZE}
                />
              )}
            </Button>
          </View>
        </View>
      </View>
      <Alert
        size="sm"
        type="warning"
        title={t(
          'Warning: Never disclose this key. Anyone with your private key can steal any assets held in your account.'
        )}
      />
    </>
  )
}

export default React.memo(PrivateKeyExport)
