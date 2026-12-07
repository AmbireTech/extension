import React, { FC, memo } from 'react'
import { View } from 'react-native'

import OpenIcon from '@common/assets/svg/OpenIcon'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import { SettingsSearchResult } from '@common/modules/settings/hooks/useSettingsSearch'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

const EXTERNAL_LINK_ICON_SIZE = 16

/** The title and the page of a settings search result, with an icon when it opens a website */
const SettingsSearchResultLabel: FC<{ result: SettingsSearchResult }> = ({ result }) => {
  const { theme } = useTheme()

  return (
    <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.flex1]}>
      <View style={[flexbox.flex1, spacings.prTy]}>
        <Text fontSize={14} weight="medium" numberOfLines={1}>
          {result.title}
        </Text>
        <Text fontSize={12} appearance="secondaryText" numberOfLines={1}>
          {result.pageLabel}
        </Text>
      </View>
      {!!result.isExternal && (
        <OpenIcon
          width={EXTERNAL_LINK_ICON_SIZE}
          height={EXTERNAL_LINK_ICON_SIZE}
          color={theme.secondaryText}
        />
      )}
    </View>
  )
}

export default memo(SettingsSearchResultLabel)
