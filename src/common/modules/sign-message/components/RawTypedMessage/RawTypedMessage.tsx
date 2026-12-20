import React, { memo, useMemo } from 'react'
import { StyleProp, TextStyle } from 'react-native'

import type { ISignMessageController } from '@ambire-common/interfaces/signMessage'
import Text from '@common/components/Text'

import { splitByFlaggedAddresses } from './helpers'

interface Props {
  text: string
  addressesStatus?: ISignMessageController['addressesStatus']
  style?: StyleProp<TextStyle>
}

/** The raw text of a typed message, with the addresses from the scam list in red */
const RawTypedMessage = ({ text, addressesStatus, style }: Props) => {
  const parts = useMemo(() => {
    const flaggedAddresses = Object.entries(addressesStatus || {})
      .filter(([, status]) => status === 'BLACKLISTED')
      .map(([address]) => address)

    return splitByFlaggedAddresses(text, flaggedAddresses)
  }, [text, addressesStatus])

  return (
    <Text selectable type="caption" appearance="secondaryText" style={style}>
      {parts.map((part) =>
        part.isFlagged ? (
          <Text key={part.offset} type="caption" appearance="errorText">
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
