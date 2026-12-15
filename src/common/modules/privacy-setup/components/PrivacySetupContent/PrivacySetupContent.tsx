import React, { FC } from 'react'
import { View } from 'react-native'

import CustomPrivacyTab from '@common/modules/privacy-setup/components/CustomPrivacyTab'
import DefaultPrivacyTab from '@common/modules/privacy-setup/components/DefaultPrivacyTab'
import MaxPrivacyTab from '@common/modules/privacy-setup/components/MaxPrivacyTab'
import type { PrivacyMode } from '@common/modules/privacy-setup/types'

type Props = {
  selectedTab: PrivacyMode
  onNetworkConnectionPress: () => void
}

/**
 * The content of the selected privacy setup tab. The screens add the tabs above it, out of the
 * scrolling content so they stay in view, and the header and the footer.
 */
const PrivacySetupContent: FC<Props> = ({ selectedTab, onNetworkConnectionPress }) => (
  <View>
    {selectedTab === 'default' && <DefaultPrivacyTab />}
    {selectedTab === 'max' && <MaxPrivacyTab />}
    {selectedTab === 'custom' && (
      <CustomPrivacyTab onNetworkConnectionPress={onNetworkConnectionPress} />
    )}
  </View>
)

export default React.memo(PrivacySetupContent)
