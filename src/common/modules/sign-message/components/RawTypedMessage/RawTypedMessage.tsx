import React, { memo, useMemo } from 'react'
import { StyleProp, TextStyle } from 'react-native'

import type { ISignMessageController } from '@ambire-common/interfaces/signMessage'
import Text from '@common/components/Text'
import useWindowSize from '@common/hooks/useWindowSize'

import { splitByFlaggedAddresses } from './helpers'

interface Props {
  text: string
  responsiveSizeMultiplier: number
  addressesStatus?: ISignMessageController['addressesStatus']
  style?: StyleProp<TextStyle>
}

/** The raw text of a typed message, with the addresses from the scam list in red */
const RawTypedMessage = ({ text, responsiveSizeMultiplier, addressesStatus, style }: Props) => {
  const { maxWidthSize } = useWindowSize()
  const fontSize = (maxWidthSize('xl') ? 14 : 12) * responsiveSizeMultiplier
  const parts = useMemo(() => {
    const flaggedAddresses = Object.entries(addressesStatus || {})
      .filter(([, status]) => status === 'BLACKLISTED')
      .map(([address]) => address)

    return splitByFlaggedAddresses(text, flaggedAddresses)
  }, [text, addressesStatus])

  return (
    <Text selectable weight="regular" fontSize={fontSize} appearance="secondaryText" style={style}>
      {parts.map((part) =>
        part.isFlagged ? (
          <Text key={part.offset} weight="regular" fontSize={fontSize} appearance="errorText">
            {part.text}
          </Text>
        ) : (
          part.text
        )
      )}
    </Text>
  )
}

export default memo(RawTypedMessage)
