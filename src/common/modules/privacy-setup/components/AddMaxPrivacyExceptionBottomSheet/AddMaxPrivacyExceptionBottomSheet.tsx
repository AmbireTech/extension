import React, { FC, RefObject, useCallback, useDeferredValue, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { View } from 'react-native'

import type { FeatureFlags } from '@ambire-common/consts/featureFlags'
import LockIcon from '@common/assets/svg/LockIcon'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import type { SheetRef } from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import Search from '@common/components/Search'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import PrivacyFlagOptions from '@common/modules/privacy-setup/components/PrivacyFlagOptions'
import { PRIVACY_SHEET_STYLE } from '@common/modules/privacy-setup/constants'
import {
  isPrivacyOptionInGroup,
  PRIVACY_OPTION_FLAGS,
  PrivacyOptionGroup
} from '@common/modules/privacy-setup/helpers/privacyOptions'
import { useMaxPrivacyExceptions } from '@common/modules/privacy-setup/hooks/usePrivacyMode'
import SwapProviderControlOption from '@common/modules/settings/components/PrivacyOptOuts/SwapProviderControlOption'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

type Props = {
  sheetRef: RefObject<SheetRef | null>
  closeBottomSheet: () => void
}

/** What the sheet lists: the features and the swap providers that weren't exceptions yet */
type ExceptionCandidates = {
  flags: (keyof FeatureFlags)[]
  hasSwapProviders: boolean
}

const GROUPS: PrivacyOptionGroup[] = ['ambireApi', 'otherServices']

const isMatch = (title: string, search: string) =>
  title.toLowerCase().includes(search.trim().toLowerCase())

/**
 * Lists what the user can turn back on while max privacy stays on. What they turn on stays in the
 * list until the sheet closes, so they can turn it off again in the same place.
 */
const AddMaxPrivacyExceptionBottomSheet: FC<Props> = ({ sheetRef, closeBottomSheet }) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const exceptions = useMaxPrivacyExceptions()
  const [openedCandidates, setOpenedCandidates] = useState<ExceptionCandidates | null>(null)
  const { control, watch, setValue } = useForm({ defaultValues: { search: '' } })
  const search = useDeferredValue(watch('search'))

  const currentCandidates = useMemo<ExceptionCandidates>(
    () => ({
      flags: PRIVACY_OPTION_FLAGS.filter((flag) => !exceptions.flags.includes(flag)),
      hasSwapProviders: !exceptions.swapProviderIds.length
    }),
    [exceptions]
  )
  // The ones there were when the sheet opened, so a row doesn't jump out of the list once it's
  // turned on. The current ones until then, so the sheet never shows an empty list as it opens
  const candidates = openedCandidates ?? currentCandidates

  const keepCandidates = useCallback(() => {
    setValue('search', '')
    setOpenedCandidates(currentCandidates)
  }, [currentCandidates, setValue])

  const forgetCandidates = useCallback(() => setOpenedCandidates(null), [])

  const groupTitles: Record<PrivacyOptionGroup, string> = useMemo(
    () => ({ ambireApi: t(SETTINGS_ITEMS.ambireApi.title), otherServices: t('Other services') }),
    [t]
  )

  const matchingFlags = useMemo(
    () => candidates.flags.filter((flag) => isMatch(t(SETTINGS_ITEMS[flag].title), search)),
    [candidates.flags, search, t]
  )
  const isSwapProviderMatching =
    candidates.hasSwapProviders && isMatch(t(SETTINGS_ITEMS.swapProvider.title), search)

  const headerComponent = useMemo(
    () => <ModalHeader title={t('Add an exception')} handleClose={closeBottomSheet} />,
    [closeBottomSheet, t]
  )

  const footerComponent = useMemo(
    () => (
      <Button
        type="primary"
        text={t('Done')}
        onPress={closeBottomSheet}
        hasBottomSpacing={false}
        testID="max-privacy-add-exception-done-btn"
      />
    ),
    [closeBottomSheet, t]
  )

  const renderEmptyText = () => {
    if (!candidates.flags.length && !candidates.hasSwapProviders)
      return t('Everything is already on.')

    return t('No feature matches your search.')
  }

  const hasMatches = !!matchingFlags.length || isSwapProviderMatching

  return (
    <BottomSheet
      id="max-privacy-add-exception"
      sheetRef={sheetRef}
      closeBottomSheet={closeBottomSheet}
      onOpen={keepCandidates}
      onClosed={forgetCandidates}
      HeaderComponent={headerComponent}
      FooterComponent={footerComponent}
      style={PRIVACY_SHEET_STYLE}
    >
      <Text fontSize={14} appearance="secondaryText" style={spacings.mbSm}>
        {t('Turn on only what you need. Max privacy stays on.')}
      </Text>
      <Search
        control={control}
        placeholder={t('Search features')}
        containerStyle={spacings.mbLg}
        testID="max-privacy-add-exception-search"
      />
      {GROUPS.map((group) => {
        const groupFlags = matchingFlags.filter((flag) => isPrivacyOptionInGroup(flag, group))
        const hasSwapProviders = group === 'otherServices' && isSwapProviderMatching
        if (!groupFlags.length && !hasSwapProviders) return null

        return (
          <View key={group} style={spacings.mbSm}>
            <Text fontSize={12} weight="medium" appearance="secondaryText" style={spacings.mbTy}>
              {groupTitles[group]}
            </Text>
            <PrivacyFlagOptions flags={groupFlags} />
            {hasSwapProviders && <SwapProviderControlOption />}
          </View>
        )
      })}
      {!hasMatches && (
        <Text fontSize={14} appearance="secondaryText" style={spacings.mbLg}>
          {renderEmptyText()}
        </Text>
      )}
      <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mbSm]}>
        <LockIcon width={14} height={14} color={theme.secondaryText} style={spacings.mrTy} />
        <Text fontSize={12} appearance="secondaryText" style={flexbox.flex1}>
          {t('Account checks when you import and new features stay off in Max privacy.')}
        </Text>
      </View>
    </BottomSheet>
  )
}

export default React.memo(AddMaxPrivacyExceptionBottomSheet)
