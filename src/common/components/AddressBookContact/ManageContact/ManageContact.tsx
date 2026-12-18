import React, { FC, useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'

import Avatar from '@common/components/Avatar'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Dialog from '@common/components/Dialog'
import DialogButton from '@common/components/Dialog/DialogButton'
import DialogFooter from '@common/components/Dialog/DialogFooter'
import { isWeb } from '@common/config/env'
import Dropdown, { DropdownItem, MENU_ICONS } from '@common/components/Dropdown'
import EditNameBottomSheet from '@common/components/EditNameBottomSheet'
import Input from '@common/components/Input'
import Text from '@common/components/Text'
import useController from '@common/hooks/useController'
import useControllersMiddleware from '@common/hooks/useControllersMiddleware'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

/** The longest contact name a user can enter */
const CONTACT_NAME_MAX_LENGTH = 32

interface Props {
  address: string
  name: string
  /** Adds a "Rename" option, which opens a sheet for the new name */
  canRename?: boolean
  /** Adds a "Delete Contact" option */
  canDelete?: boolean
}

const ManageContact: FC<Props> = ({ address, name, canRename, canDelete }) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { addToast } = useToast()
  const { dispatch } = useControllersMiddleware()
  const { dispatch: addressBookDispatch } = useController('AddressBookController')
  const { ref: dialogRef, open: openDialog, close: closeDialog } = useSheetRef()
  // Mounted only while open, as the address book renders one of these per contact
  const [isRenameSheetMounted, setIsRenameSheetMounted] = useState(false)
  const [newName, setNewName] = useState(name)

  const menu = useMemo(
    (): DropdownItem[] => [
      ...(canRename ? [{ label: t('Rename'), value: 'rename', icon: MENU_ICONS.rename }] : []),
      ...(canDelete
        ? [
            {
              label: t('Delete Contact'),
              value: 'delete',
              icon: MENU_ICONS.remove,
              isDestructive: true
            }
          ]
        : [])
    ],
    [canDelete, canRename, t]
  )

  const onSelect = (item: { label: string; value: string }) => {
    if (item.value === 'rename') {
      setNewName(name)
      setIsRenameSheetMounted(true)
    }
    if (item.value === 'delete') openDialog()
  }

  const unmountRenameSheet = useCallback(() => setIsRenameSheetMounted(false), [])

  const trimmedName = newName.trim()

  const saveName = useCallback(async () => {
    dispatch({
      type: 'ADDRESS_BOOK_CONTROLLER_RENAME_CONTACT',
      params: { address, newName: trimmedName }
    })
  }, [address, dispatch, trimmedName])

  const removeContact = () => {
    addressBookDispatch({
      type: 'method',
      params: {
        method: 'removeManuallyAddedContact',
        args: [address]
      }
    })
    closeDialog()
    addToast(t(`Successfully deleted ${name} from your Address Book.`))
  }

  if (!menu.length) return null

  return (
    <>
      <Dropdown
        data={menu}
        onSelect={onSelect}
        // The contact row turns grey on hover, which only the web has
        buttonSurface={isWeb ? 'changing' : 'white'}
      />
      {isRenameSheetMounted && (
        <EditNameBottomSheet
          id="edit-contact-name"
          title={t('Edit contact name')}
          canSave={!!trimmedName && trimmedName !== name}
          onSave={saveName}
          successMessage={t('Contact name updated.')}
          onClosed={unmountRenameSheet}
          testID="edit-contact-name"
        >
          {(save) => (
            <>
              <View style={[flexbox.alignCenter, spacings.mbXl]}>
                <Avatar pfp={address} address={address} size={48} style={spacings.mbSm} />
                <Text fontSize={12} appearance="secondaryText" selectable style={text.center}>
                  {address}
                </Text>
              </View>
              <Input
                defaultValue={name}
                onChangeText={setNewName}
                onSubmitEditing={save}
                maxLength={CONTACT_NAME_MAX_LENGTH}
                label={t('Contact name')}
                // The default background is the sheet's own, which hides the field while it isn't focused
                backgroundColor={theme.secondaryBackground}
                autoFocus
                containerStyle={spacings.mb0}
                testID="edit-contact-name"
              />
            </>
          )}
        </EditNameBottomSheet>
      )}
      {!!canDelete && (
        <Dialog
          dialogRef={dialogRef}
          id="delete-contact"
          title={t('Delete Contact')}
          text={t(`Are you sure you want to delete ${name} from your Address Book?`)}
          closeDialog={closeDialog}
        >
          <DialogFooter horizontalAlignment="justifyEnd">
            <DialogButton
              style={flexbox.flex1}
              text={t('Delete')}
              type="danger"
              onPress={removeContact}
            />
          </DialogFooter>
        </Dialog>
      )}
    </>
  )
}

export default ManageContact
