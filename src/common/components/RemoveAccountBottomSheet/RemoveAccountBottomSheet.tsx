import React, { FC, useCallback, useState } from 'react'

import { Account } from '@ambire-common/interfaces/account'
import { Key } from '@ambire-common/interfaces/keystore'
import BottomSheet from '@common/components/BottomSheet'
import useSheetRef, { SheetRef } from '@common/components/BottomSheet/useSheetRef'
import ExportKey from '@common/components/ExportKey'
import RemoveAccount from '@common/components/RemoveAccountBottomSheet/RemoveAccount'
import { isWeb } from '@common/config/env'
import useCompactLayout from '@common/hooks/useCompactLayout'
import spacings from '@common/styles/spacings'
import { getUiType } from '@common/utils/uiType'

interface Props {
  sheetRef: React.RefObject<SheetRef | null>
  /** The account to remove, kept by the caller until `onClosed` */
  account: Account | null
  closeBottomSheet: () => void
  onClosed: () => void
}

const { isPopup } = getUiType()

const REMOVE_ACCOUNT_SHEET_STYLE = {
  ...spacings.pvLg,
  ...(isPopup ? {} : { maxWidth: 432 })
}
const EXPORT_KEY_SHEET_STYLE = { ...REMOVE_ACCOUNT_SHEET_STYLE, minHeight: 432 }

/** Asks the user to confirm removing an account, with an export of the keys it deletes. */
const RemoveAccountBottomSheet: FC<Props> = ({ sheetRef, account, closeBottomSheet, onClosed }) => {
  const { isCompactLayout } = useCompactLayout()
  const { ref: sheetRefExportKey, open: openExportKey, close: closeExportKey } = useSheetRef()
  const [keyToExport, setKeyToExport] = useState<Key | null>(null)

  const handleExportPress = useCallback(
    (key: Key) => {
      setKeyToExport(key)
      openExportKey()
    },
    [openExportKey]
  )

  const handleExportKeyClosed = useCallback(() => setKeyToExport(null), [])

  return (
    <>
      <BottomSheet
        id="remove-account-sheet"
        type={isWeb ? 'modal' : 'bottom-sheet'}
        sheetRef={sheetRef}
        closeBottomSheet={closeBottomSheet}
        onClosed={onClosed}
        style={isCompactLayout ? undefined : REMOVE_ACCOUNT_SHEET_STYLE}
      >
        {!!account && (
          <RemoveAccount
            // A new account starts with the backup unconfirmed
            key={account.addr}
            account={account}
            onCancel={closeBottomSheet}
            onRemoved={closeBottomSheet}
            onExportPress={handleExportPress}
          />
        )}
      </BottomSheet>
      <BottomSheet
        id="remove-account-export-key-sheet"
        type={isWeb ? 'modal' : 'bottom-sheet'}
        sheetRef={sheetRefExportKey}
        closeBottomSheet={closeExportKey}
        onClosed={handleExportKeyClosed}
        scrollViewProps={isWeb ? { contentContainerStyle: { flex: 1 } } : undefined}
        containerInnerWrapperStyles={{ flex: 1 }}
        style={isCompactLayout ? undefined : EXPORT_KEY_SHEET_STYLE}
      >
        {!!account && !!keyToExport && (
          <ExportKey
            account={account}
            keyAddr={keyToExport.addr}
            keyLabel={keyToExport.label}
            onBackButtonPress={closeExportKey}
          />
        )}
      </BottomSheet>
    </>
  )
}

export default React.memo(RemoveAccountBottomSheet)
