import React, { useCallback } from 'react'

import ControlOption from '@common/components/ControlOption'
import FatToggle from '@common/components/FatToggle'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import PrivacyItemIconTile from '@common/modules/privacy-setup/components/PrivacyItemIconTile'
import { selectNewFeaturesOff } from '@common/selectors/featureFlags'
import spacings from '@common/styles/spacings'

/**
 * Whether the features added in later versions come on, or start off until the user turns them
 * on. Shows and sets only `newFeaturesOff`, so the features there are now stay as they are.
 * Turning them on leaves max privacy, which keeps them off.
 */
const NewFeaturesControlOption = () => {
  const { t } = useTranslation()
  const { state: newFeaturesOff, dispatch: featureFlagsDispatch } = useController(
    'FeatureFlagsController',
    selectNewFeaturesOff
  )
  const areNewFeaturesOn = !newFeaturesOff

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
      description={t('When off, the features we add later start off until you turn them on.')}
      isDescriptionBelow
      forceDescriptionOnMobile
      renderIcon={<PrivacyItemIconTile type="sparkles" />}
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
