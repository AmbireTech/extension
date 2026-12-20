import { memo, useMemo } from 'react'
import { StyleProp, View, ViewStyle } from 'react-native'

import { toPersonalSignHex } from '@ambire-common/libs/signMessage/utils'
import HumanizedVisualization, {
  hasVisualizationContent,
  shouldUseDetailedLayout
} from '@common/components/HumanizedVisualization'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import FallbackVisualization from '@common/modules/sign-message/components/FallbackVisualization/FallbackVisualization'
import spacings from '@common/styles/spacings'
import { getMessageAsText } from '@common/utils/messageToString'

import type { Message, UserRequest } from '@ambire-common/interfaces/userRequest'
import type { IrMessage } from '@ambire-common/libs/humanizer/interfaces'

type SignMessageRequest = Extract<UserRequest, { kind: 'message' | 'typedMessage' }>

type Props = {
  request: SignMessageRequest
  humanizedMessage?: IrMessage
  style?: StyleProp<ViewStyle>
}

const visualizationStyle = { width: '100%', minWidth: 0 } as const
const fallbackVisualizationStyle = {
  backgroundColor: 'transparent',
  flex: 0,
  minHeight: 0
} as const
const markPreviewAsRead = () => undefined

const CompactMessagePreview = ({ request, humanizedMessage, style }: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const plainTextMessage = useMemo(() => {
    if (request.kind !== 'message') return undefined

    return getMessageAsText(toPersonalSignHex(request.meta.params.message)) || t('(Empty message)')
  }, [request, t])
  const typedMessageToSign = useMemo<Message | null>(() => {
    if (request.kind !== 'typedMessage') return null

    return {
      fromRequestId: request.id,
      content: { kind: request.kind, ...request.meta.params },
      accountAddr: request.meta.accountAddr,
      chainId: request.meta.chainId,
      signature: null
    }
  }, [request])
  // The sign message controller holds one humanization, which must not be shown for other requests
  const ownHumanizedMessage =
    humanizedMessage?.fromRequestId === request.id ? humanizedMessage : undefined
  const visualization = ownHumanizedMessage?.fullVisualization
  const hasRows = !!visualization?.fields.length
  const isDetailedLayout = useMemo(
    () => !!visualization && hasRows && shouldUseDetailedLayout(visualization),
    [hasRows, visualization]
  )

  if (request.kind === 'message') {
    return (
      <View style={style}>
        <Text type="caption" selectable appearance="secondaryText">
          {plainTextMessage}
        </Text>
      </View>
    )
  }

  if (!visualization || !hasVisualizationContent(visualization)) {
    return (
      <View style={style}>
        <FallbackVisualization
          messageToSign={typedMessageToSign}
          humanizedMessage={ownHumanizedMessage}
          setHasReachedBottom={markPreviewAsRead}
          hasReachedBottom
          scrollEnabled={false}
          withTwoColumnDataRow
          withDecimalIntegerRows
          disableScroll
          containerStyle={[fallbackVisualizationStyle, spacings.ph0, spacings.pv0]}
          separatorColor={theme.primaryBorder}
        />
      </View>
    )
  }

  return (
    <View style={style}>
      <HumanizedVisualization
        data={visualization}
        chainId={request.meta.chainId}
        sizeMultiplierSize={0.5}
        textType="caption"
        imageSize={12}
        hasPadding={false}
        mode={isDetailedLayout ? 'description' : 'summary'}
        showDescriptionTitle={isDetailedLayout}
        isTransactionSummaryLayout={hasRows && !isDetailedLayout}
        disableFlex
        style={visualizationStyle}
      />
    </View>
  )
}

export default memo(CompactMessagePreview)
