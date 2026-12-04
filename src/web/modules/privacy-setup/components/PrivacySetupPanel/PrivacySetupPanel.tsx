import React, { FC, ReactNode } from 'react'
import { View } from 'react-native'

import Panel from '@common/components/Panel'
import ScrollableWrapper from '@common/components/ScrollableWrapper'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import {
  TabLayoutContainer,
  TabLayoutWrapperMainContent
} from '@web/components/TabLayoutWrapper/TabLayoutWrapper'

type Props = {
  title: string
  onBackPress: () => void
  /** Stays in view above the scrolling content */
  header?: ReactNode
  footer?: ReactNode
  children: ReactNode
}

/**
 * The panel the privacy setup pages are in during the first setup: the same as the onboarding
 * steps, in width and in where it starts. The content scrolls inside it, between the header and
 * the footer.
 */
const PrivacySetupPanel: FC<Props> = ({ title, onBackPress, header, footer, children }) => {
  const { theme } = useTheme()

  return (
    <TabLayoutContainer backgroundColor={theme.secondaryBackground}>
      <TabLayoutWrapperMainContent isOnboardingLayout>
        <Panel
          type="onboarding"
          spacingsSize="small"
          withBackButton
          onBackButtonPress={onBackPress}
          title={title}
          titleContainerStyle={spacings.mbLg}
        >
          <View style={flexbox.flex1}>
            {header}
            <ScrollableWrapper style={flexbox.flex1}>{children}</ScrollableWrapper>
            {!!footer && <View style={spacings.pt}>{footer}</View>}
          </View>
        </Panel>
      </TabLayoutWrapperMainContent>
    </TabLayoutContainer>
  )
}

export default React.memo(PrivacySetupPanel)
