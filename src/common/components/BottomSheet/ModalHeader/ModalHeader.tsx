import React, { FC } from 'react'
import { View, ViewStyle } from 'react-native'

import { useIsInsideBottomSheet } from '@common/components/BottomSheet/BottomSheetContext'
import SheetHeaderRow from '@common/components/BottomSheet/SheetHeaderRow'
import { HEADER_BUTTON_SIZE } from '@common/components/HeaderButton'
import Text, { isViewElement } from '@common/components/Text'
import { isMobile } from '@common/config/env'
import useCompactLayout from '@common/hooks/useCompactLayout'
import Header from '@common/modules/header/components/Header'
import spacings, { SPACING_TY } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

interface Props {
  handleClose?: () => void
  title?: React.ReactNode
  titlePosition?: 'left' | 'center'
  style?: ViewStyle
  hasAmbireLogo?: boolean
  forceBackButtonOnMobile?: boolean
  children?: React.ReactNode
  headerTestID?: string
}

const ModalHeader: FC<Props> = ({
  handleClose,
  title,
  titlePosition: titlePositionProp = 'center',
  style,
  children,
  forceBackButtonOnMobile,
  headerTestID
}) => {
  const { isNarrowWebLayout } = useCompactLayout()
  // A sheet already spaces its content below the grabber, the same for every sheet
  const isInSheet = useIsInsideBottomSheet()
  const containerStyle = {
    ...(isInSheet ? spacings.pt0 : spacings.ptTy),
    ...spacings.pb0,
    ...spacings.ph0,
    ...spacings.mb0
  }
  const withSideContainers = !!handleClose || !!children
  const showBackButton = ((handleClose && !isMobile) || forceBackButtonOnMobile) && !!handleClose
  // On web the title sits next to the back arrow instead of being centered (a sheet draws its own)
  const isWebTitleNextToBackButton = showBackButton && !isMobile && !isInSheet
  const titlePosition = isWebTitleNextToBackButton ? 'left' : titlePositionProp
  const shouldBalanceCenteredTitle = titlePosition === 'center' && showBackButton && !children

  const wrapperStyle = {
    ...(isMobile ? spacings.mb : spacings.mbLg),
    ...style,
    minHeight: 28
  }

  // Sheets draw the X (and ‹ back) of the design around a centered title,
  // with `children` (right side actions) left of the X
  if (isInSheet) {
    return (
      <SheetHeaderRow
        onBack={forceBackButtonOnMobile ? handleClose : undefined}
        rightContent={children}
        style={style}
      >
        {!!title &&
          (isViewElement(title) ? (
            title
          ) : (
            <Text
              type="title"
              testID={headerTestID}
              style={{ width: '100%', textAlign: titlePosition === 'left' ? 'left' : 'center' }}
            >
              {title}
            </Text>
          ))}
      </SheetHeaderRow>
    )
  }

  // The row layout places the title right after the arrow. The one below overlays the title
  // across the full width, so a left aligned one would end up under the arrow
  if (isNarrowWebLayout || isWebTitleNextToBackButton) {
    return (
      <Header.Wrapper containerStyle={containerStyle} style={wrapperStyle}>
        <View
          style={[
            flexbox.directionRow,
            flexbox.alignCenter,
            { width: '100%', minHeight: 28, columnGap: SPACING_TY }
          ]}
        >
          {showBackButton ? (
            <View style={{ flexShrink: 0 }}>
              <Header.BackButton onGoBackPress={handleClose} forceBack displayIn="always" />
            </View>
          ) : null}

          {!!title && (
            <View
              style={{
                flex: 1,
                minWidth: 0,
                alignItems: titlePosition === 'center' ? 'center' : 'flex-start'
              }}
            >
              <Text
                testID={headerTestID}
                type="title"
                numberOfLines={1}
                ellipsizeMode="tail"
                style={{
                  width: '100%',
                  textAlign: titlePosition === 'center' ? 'center' : 'left'
                }}
              >
                {title}
              </Text>
            </View>
          )}

          {children ? (
            <View style={{ flexShrink: 0, maxWidth: '55%' }}>{children}</View>
          ) : shouldBalanceCenteredTitle ? (
            <View style={{ width: HEADER_BUTTON_SIZE, flexShrink: 0 }} />
          ) : null}
        </View>
      </Header.Wrapper>
    )
  }

  return (
    <Header.Wrapper containerStyle={containerStyle} style={wrapperStyle}>
      {withSideContainers && (
        <Header.Container side="left">
          {showBackButton && (
            <Header.BackButton onGoBackPress={handleClose} forceBack displayIn="always" />
          )}
        </Header.Container>
      )}
      {/* We are making the title absolute to be able to fit different sized elements on the right
      without changing the flexbox layout to make it fit every possible combination */}
      <View
        style={{
          position: 'absolute',
          width: '100%',
          left: 0,
          height: '100%',
          justifyContent: 'center',
          alignItems: titlePosition === 'left' ? 'flex-start' : 'center',
          pointerEvents: 'none',
          // Off the buttons on both sides by 8, which keeps a centered title in the middle
          paddingHorizontal: withSideContainers ? HEADER_BUTTON_SIZE + SPACING_TY : 0
        }}
      >
        <Header.Title testID={headerTestID}>{title}</Header.Title>
      </View>
      {withSideContainers && (
        <Header.Container
          side="right"
          // Sizing the container to its content prevents wide children (like buttons with
          // long labels) from wrapping in the narrow mobile viewport
          style={isMobile ? { flex: 0 } : undefined}
        >
          {children}
        </Header.Container>
      )}
    </Header.Wrapper>
  )
}

export default React.memo(ModalHeader)
