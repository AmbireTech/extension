import React, { useCallback } from 'react'

import StarsIcon from '@common/assets/svg/StarsIcon'
import ControlOption from '@common/components/ControlOption'
import FatToggle from '@common/components/FatToggle'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectMaxPrivacy = (state: AllControllersMappingType['FeatureFlagsController']) =>
  state.maxPrivacy

/**
 * Whether the features added in later versions come on, or start off until the user turns them
 * on. Shows and sets only `maxPrivacy`, so the features there are now stay as they are.
 */
const NewFeaturesControlOption = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { state: maxPrivacy, dispatch: featureFlagsDispatch } = useController(
    'FeatureFlagsController',
    selectMaxPrivacy
  )
  const areNewFeaturesOn = !maxPrivacy

  const toggleNewFeatures = useCallback(() => {
    featureFlagsDispatch({
      type: 'method',
      params: { method: 'setNewFeaturesOff', args: [areNewFeaturesOn] }
    })
  }, [areNewFeaturesOn, featureFlagsDispatch])

  return (
    <ControlOption
      style={spacings.mbTy}
      title={t('Turn on new features automatically')}
      titleFontSize={14}
      description={t(
        'When off, the features we add later start off until you turn them on.'
      )}
      descriptionFontSize={12}
      isDescriptionBelow
      forceDescriptionOnMobile
      renderIcon={<StarsIcon width={20} height={20} color={theme.iconPrimary} />}
    >
      <FatToggle
        isOn={areNewFeaturesOn}
        onToggle={toggleNewFeatures}
        trackStyle={spacings.mr0}
        testID="new-features-toggle"
      />
    </ControlOption>
  )
}

export default React.memo(NewFeaturesControlOption)
