import React from 'react'
import { View } from 'react-native'

import ExpandableCard from '@common/components/ExpandableCard'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import PrivacyItemIconTile from '@common/modules/privacy-setup/components/PrivacyItemIconTile'
import OptOutControlOption from '@common/modules/settings/components/PrivacyOptOuts/OptOutControlOption'
import SettingsSearchHighlight from '@common/modules/settings/components/SettingsSearchHighlight'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'
import useSettingsSearchTarget from '@common/modules/settings/hooks/useSettingsSearchTarget'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

// The same padding as the other rows, so the icons and the titles line up
const HEADER_STYLE = { ...spacings.ph, ...spacings.pvSm }

const NamePrivacyOptions = () => {
  const { t } = useTranslation()
  const { targetRef, isHighlighted, endHighlight } = useSettingsSearchTarget('namePrivacy')

  return (
    <ExpandableCard
      isInitiallyExpanded
      arrowPosition="right"
      style={spacings.mbTy}
      contentStyle={HEADER_STYLE}
      content={
        <View ref={targetRef} style={[flexbox.directionRow, flexbox.alignCenter]}>
          <PrivacyItemIconTile type="at" style={spacings.mrTy} />
          <Text fontSize={14} weight="medium">
            {t(SETTINGS_ITEMS.namePrivacy.title)}
          </Text>
          {isHighlighted && <SettingsSearchHighlight onEnd={endHighlight} />}
        </View>
      }
      expandedContent={
        <View>
          <OptOutControlOption
            settingsItemId="domainsLookupAllAccounts"
            title={t(SETTINGS_ITEMS.domainsLookupAllAccounts.title)}
            description={t(SETTINGS_ITEMS.domainsLookupAllAccounts.description)}
            icon={<PrivacyItemIconTile type="users" />}
            flag="domainsLookupAllAccounts"
          />
          <OptOutControlOption
            settingsItemId="domainsAvatars"
            title={t(SETTINGS_ITEMS.domainsAvatars.title)}
            description={t(SETTINGS_ITEMS.domainsAvatars.description)}
            icon={<PrivacyItemIconTile type="user" />}
            flag="domainsAvatars"
          />
          <OptOutControlOption
            settingsItemId="domainsCcipRead"
            title={t(SETTINGS_ITEMS.domainsCcipRead.title)}
            description={t(SETTINGS_ITEMS.domainsCcipRead.description)}
            icon={<PrivacyItemIconTile type="search" />}
            flag="domainsCcipRead"
            style={spacings.mb0}
          />
        </View>
      }
    />
  )
}

export default React.memo(NamePrivacyOptions)
