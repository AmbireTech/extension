import React, { ReactNode, useCallback, useState } from 'react'
import { View, ViewStyle } from 'react-native'

import BottomSheet from '@common/components/BottomSheet'
import SheetHeaderRow from '@common/components/BottomSheet/SheetHeaderRow'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import ButtonWithLoader from '@common/components/ButtonWithLoader/ButtonWithLoader'
import GlassView from '@common/components/GlassView'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useToast from '@common/hooks/useToast'
import spacings, { SPACING_LG, SPACING_SM } from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

const WIDE_MODAL_STYLE: ViewStyle = { maxWidth: 400, ...spacings.pvLg, ...spacings.phLg }

type Props = {
  /** The bottom sheet's id */
  id: string
  title: string
  /** Whether the entered name can be saved, e.g. it is not empty and differs from the current */
  canSave: boolean
  /**
   * Saves the new name. The sheet keeps loading until the returned promise settles,
   * then closes on success or shows an error and stays open on failure
   */
  onSave: () => Promise<void>
  /** The toast shown once the name is saved */
  successMessage: string
  /** Called once the closing animation ends, so the caller can unmount the sheet */
  onClosed: () => void
  /** Prefixes the buttons' test ids */
  testID: string
  /** The sheet's content, given the save to call when an input is submitted */
  children: (save: () => void) => ReactNode
}

/**
 * A modal (a bottom sheet on narrow screens and mobile) for renaming something, e.g. an account.
 * Opens itself on mount and closes itself once the new name is saved.
 */
const EditNameBottomSheet = ({
  id,
  title,
  canSave: canSaveName,
  onSave,
  successMessage,
  onClosed,
  testID,
  children
}: Props) => {
  const { t } = useTranslation()
  const { addToast } = useToast()
  const { isCompactLayout } = useCompactLayout()
  const { ref: sheetRef, close } = useSheetRef()
  const [isSaving, setIsSaving] = useState(false)

  const canSave = canSaveName && !isSaving

  // The save can't be called back once sent, so the sheet stays open until it settles
  const handleClose = useCallback(() => {
    if (isSaving) return

    close()
  }, [close, isSaving])

  const handleSave = useCallback(async () => {
    if (!canSave) return

    setIsSaving(true)
    try {
      await onSave()
      addToast(successMessage)
      close()
    } catch (error) {
      // Not reported here, as the controller already reports the failed save
      console.error('Saving the name failed', error)
      setIsSaving(false)
      addToast(t("Couldn't save the new name. Please try again."), { type: 'error' })
    }
  }, [addToast, canSave, close, onSave, successMessage, t])

  // The sheet's X closes it, so there is no Cancel next to Save
  const renderSaveButton = (buttonStyle?: ViewStyle) => (
    <ButtonWithLoader
      type="primary"
      // Full width and 50 tall like the field in the sheet footer, 40 in the wide modal's glass pill
      size={isCompactLayout ? 'regular' : 'smaller'}
      text={isSaving ? '' : t('Save')}
      onPress={handleSave}
      disabled={!canSave}
      isLoading={isSaving}
      style={buttonStyle}
      testID={`${testID}-save-button`}
    />
  )

  return (
    <BottomSheet
      id={id}
      // Narrow screens (side panel, mobile) get a regular bottom sheet, wide screens a centered modal
      type={isCompactLayout ? 'bottom-sheet' : 'modal'}
      sheetRef={sheetRef}
      closeBottomSheet={handleClose}
      shouldBeClosableOnDrag={!isSaving}
      onClosed={onClosed}
      autoOpen
      style={isCompactLayout ? undefined : WIDE_MODAL_STYLE}
      // On narrow screens the buttons stay pinned to the bottom of the sheet
      FooterComponent={isCompactLayout && <View style={spacings.ptLg}>{renderSaveButton()}</View>}
    >
      <SheetHeaderRow style={spacings.mbXl}>
        <Text fontSize={20} weight="medium" style={text.center}>
          {title}
        </Text>
      </SheetHeaderRow>
      {children(handleSave)}
      {!isCompactLayout && (
        // On wide screens the button sits centered in a glass pill instead of filling the width
        <View style={[flexbox.directionRow, flexbox.justifyCenter, spacings.pt2Xl]}>
          {/* Concentric with the 40 tall button, 12 in from its edges */}
          <GlassView borderRadius={getPillRadius(40) + SPACING_SM}>
            <View
              style={[
                flexbox.directionRow,
                spacings.phSm,
                spacings.pvSm,
                { columnGap: SPACING_LG }
              ]}
            >
              {renderSaveButton({ minWidth: 99 })}
            </View>
          </GlassView>
        </View>
      )}
    </BottomSheet>
  )
}

export default EditNameBottomSheet
