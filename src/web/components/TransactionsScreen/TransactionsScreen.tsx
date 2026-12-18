import React, { FC, useState } from 'react'
import { LayoutChangeEvent, View } from 'react-native'

import FooterGlassView from '@common/components/FooterGlassView'
import ItemPanel from '@common/components/ItemPanel'
import ScrollableWrapper from '@common/components/ScrollableWrapper'
import AccountHeaderCard from '@common/modules/dashboard/components/AccountHeaderCard'
import useCompactLayout from '@common/hooks/useCompactLayout'
import spacings, { SPACING, SPACING_SM } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { getUiType } from '@common/utils/uiType'

import LayoutWrapper from '../../../common/components/LayoutWrapper'

const { isRequestWindow } = getUiType()

type WrapperProps = {
  children: React.ReactNode
}

type ContentProps = {
  children: React.ReactNode
  buttons: React.ReactNode
}

const Wrapper: FC<WrapperProps> = ({ children }) => {
  const { isNarrowWebLayout } = useCompactLayout()

  return (
    <LayoutWrapper
      style={isRequestWindow ? { borderRadius: 0, height: '100%' } : {}}
      backgroundStyle={isRequestWindow ? spacings.pt0 : {}}
    >
      {/* In a narrow view it spaces the content below, like on mobile */}
      <AccountHeaderCard style={isNarrowWebLayout && spacings.mbSm} />
      {children}
    </LayoutWrapper>
  )
}

const Content: FC<ContentProps> = ({ children, buttons }) => {
  const { isNarrowWebLayout } = useCompactLayout()
  // Reserves exactly as much scroll space as the floating (wide view) footer occupies, so content
  // only becomes scrollable once it would otherwise be covered by the footer, not before
  const [footerHeight, setFooterHeight] = useState(0)
  const handleFooterLayout = (event: LayoutChangeEvent) => {
    setFooterHeight(event.nativeEvent.layout.height)
  }

  return (
    // In a narrow view the header already spaces the content and the footer pads its own bottom edge
    <View style={[flexbox.flex1, spacings.pvSm, isNarrowWebLayout && spacings.pv0]}>
      <ScrollableWrapper
        contentContainerStyle={[
          flexbox.flex1,
          spacings.ph,
          !isNarrowWebLayout && { paddingBottom: footerHeight ? footerHeight + SPACING_SM : 0 }
        ]}
      >
        {children}
      </ScrollableWrapper>
      <FooterGlassView
        size="sm"
        // In a narrow view the footer sits under the content like on mobile, instead of floating over it
        absolute={!isNarrowWebLayout}
        fullWidth={isNarrowWebLayout}
        style={isRequestWindow && !isNarrowWebLayout ? { bottom: SPACING } : {}}
        onLayout={handleFooterLayout}
      >
        {isNarrowWebLayout ? (
          buttons
        ) : (
          <View style={[flexbox.directionRow, flexbox.alignCenter]}>{buttons}</View>
        )}
      </FooterGlassView>
    </View>
  )
}

export { Content, ItemPanel, Wrapper }
