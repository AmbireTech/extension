import React, { FC } from 'react'
import { View } from 'react-native'

import type { FeatureFlags } from '@ambire-common/consts/featureFlags'
import { useTranslation } from '@common/config/localization'
import PrivacyItemIconTile from '@common/modules/privacy-setup/components/PrivacyItemIconTile'
import { getPrivacyOptionIcon } from '@common/modules/privacy-setup/helpers/privacyOptions'
import OptOutControlOption from '@common/modules/settings/components/PrivacyOptOuts/OptOutControlOption'
import useOptOutExtras from '@common/modules/settings/components/PrivacyOptOuts/useOptOutExtras'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'

type Props = {
  flags: (keyof FeatureFlags)[]
}

/**
 * A toggle for each of the features, one per row, with the same title, description and rules as
 * in the Custom tab, for the exceptions of max privacy. They turn off without asking first (e.g.
 * the Safe accounts that stop syncing), as the user turned them on themselves, knowing what they
 * are for. Not search targets of the settings, as the Custom tab has those.
 */
const PrivacyFlagOptions: FC<Props> = ({ flags }) => {
  const { t } = useTranslation()
  const { requiredBy, action } = useOptOutExtras()

  return (
    <View>
      {flags.map((flag) => (
        <OptOutControlOption
          key={flag}
          title={t(SETTINGS_ITEMS[flag].title)}
          description={t(SETTINGS_ITEMS[flag].description)}
          icon={<PrivacyItemIconTile type={getPrivacyOptionIcon(flag)} />}
          flag={flag}
          requiredBy={requiredBy[flag]}
          action={action[flag]}
        />
      ))}
    </View>
  )
}

export default React.memo(PrivacyFlagOptions)
