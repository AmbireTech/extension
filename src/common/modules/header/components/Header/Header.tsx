import React, { useEffect, useState } from 'react'
import { View, ViewStyle } from 'react-native'
import { TextProps } from 'react-native-svg'

import AccountData from '@common/components/AccountData'
import AccountDataDetailed from '@common/components/AccountDataDetailed'
import AmbireLogoHorizontalWithOG from '@common/components/AmbireLogoHorizontalWithOG'
import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import { titleChangeEventStream } from '@common/hooks/useNavigation'
import useRoute from '@common/hooks/useRoute'
import routesConfig from '@common/modules/router/config/routesConfig'
import spacings, { SCREEN_MARGIN, SPACING_TY, TAB_CARD_MARGIN } from '@common/styles/spacings'
import { getUiType } from '@common/utils/uiType'
import flexbox from '@common/styles/utils/flexbox'
import { tabLayoutWidths } from '@web/components/TabLayoutWrapper'

import HeaderBackButton, { DisplayIn } from '../HeaderBackButton'

type Width = 'sm' | 'md' | 'lg' | 'xl' | 'full'

const HEADER_HEIGHT = 60
// On the content's edge: the tab card's margin, or the phone's in every phone-sized view
const HEADER_MARGIN_STYLE = {
  paddingHorizontal: getUiType().isTab ? TAB_CARD_MARGIN : SCREEN_MARGIN
}

const Wrapper = ({
  children,
  style,
  containerStyle,
  width = 'xl'
}: {
  children?: React.ReactNode
  style?: ViewStyle
  containerStyle?: ViewStyle
  width?: Width
}) => {
  return (
    <View
      style={[
        HEADER_MARGIN_STYLE,
        isWeb && spacings.pvSm,
        isWeb && spacings.ptMd,
        // Content starts 16 under the header
        isMobile && spacings.mb,
        {
          width: '100%'
        },
        containerStyle
      ]}
    >
      <View
        style={[
          flexbox.directionRow,
          flexbox.justifySpaceBetween,
          flexbox.alignCenter,
          {
            maxWidth: Number(tabLayoutWidths[width]),
            width: '100%',
            marginHorizontal: 'auto',
            // Keeps the title off the buttons on both sides, so it stays centered
            columnGap: SPACING_TY
          },
          style
        ]}
      >
        {children}
      </View>
    </View>
  )
}

const Title = ({ children, ...rest }: { children: React.ReactNode } & TextProps) => {
  return (
    <Text
      {...rest}
      fontSize={isMobile ? 18 : 20}
      weight="medium"
      style={[
        {
          display: 'flex'
        },
        flexbox.flex1,
        flexbox.directionRow,
        flexbox.alignCenter,
        flexbox.justifyCenter,
        {
          textAlign: 'center'
        }
      ]}
    >
      {children}
    </Text>
  )
}

type CommonHeaderProps = {
  width?: Width
  withOG?: boolean
}

const Header = ({ width, withOG }: CommonHeaderProps) => {
  return (
    <Wrapper width={width}>
      <AccountData />
    </Wrapper>
  )
}

const Container = ({
  side,
  style,
  children
}: {
  side: 'left' | 'right'
  style?: ViewStyle
  children?: React.ReactNode
}) => {
  return (
    <View style={[{ flex: 0.5 }, side === 'left' ? flexbox.alignStart : flexbox.alignEnd, style]}>
      {children}
    </View>
  )
}

const HeaderWithTitle = ({
  title: customTitle,
  displayBackButtonIn,
  children,
  withOG,
  withBackButton = true,
  width
}: {
  title?: string
  displayBackButtonIn?: DisplayIn | DisplayIn[]
  children?: React.ReactNode
  withBackButton?: boolean
} & CommonHeaderProps) => {
  const [title, setTitle] = useState('')
  const { path } = useRoute()

  useEffect(() => {
    if (!path) return

    const nextRoute = path?.substring(1)
    setTitle((routesConfig as any)?.[nextRoute]?.title || '')
  }, [path])

  useEffect(() => {
    const subscription = titleChangeEventStream!.subscribe({ next: (v) => setTitle(v) })
    return () => subscription.unsubscribe()
  }, [])

  return (
    <Wrapper width={width}>
      <Container side="left">
        {withBackButton && <HeaderBackButton displayIn={displayBackButtonIn} />}
      </Container>
      <Title>{customTitle || title}</Title>
      <Container side="right">
        {children || <AmbireLogoHorizontalWithOG withOG={withOG} />}
      </Container>
    </Wrapper>
  )
}

const HeaderWithLogoOnly = ({ width, withOG }: CommonHeaderProps & { withOG?: boolean }) => {
  return (
    <Wrapper style={flexbox.justifyEnd} width={width}>
      <AmbireLogoHorizontalWithOG withOG={withOG} />
    </Wrapper>
  )
}

// Please don't add 1000 props to the other headers.
// If you need something custom, compose it using these
Header.Wrapper = Wrapper
Header.AccountData = AccountData
Header.AccountDataDetailed = AccountDataDetailed
Header.Title = Title
Header.Container = Container
Header.BackButton = HeaderBackButton
Header.Logo = AmbireLogoHorizontalWithOG

export default Header
export { HEADER_HEIGHT, HeaderWithLogoOnly, HeaderWithTitle }
