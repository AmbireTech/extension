import { hexlify, toUtf8Bytes } from 'ethers'

import { Hex } from '@ambire-common/interfaces/hex'

import { getMessageAsText } from './messageToString'

const toHex = (text: string) => hexlify(toUtf8Bytes(text)) as Hex

describe('getMessageAsText', () => {
  it('shows messages in any language as text', () => {
    const messages = [
      'Sign in to Ambire',
      'Влезте в Ambire',
      'Ambire にログイン',
      '登录 Ambire',
      'Inicia sesión: ¿aceptas la política de préstamos en español?',
      'a\n\nb\n\nc\r\n\td',
      'gm 🔥🔥',
      ''
    ]

    expect(messages.map((message) => getMessageAsText(toHex(message)))).toEqual(messages)
  })

  it('shows data that cannot be read as hex', () => {
    const messages: Hex[] = [
      // a hash, which is not valid UTF-8
      '0x9c22ff5f21f0b81b113e63f7db6da94fedef11b2119b4088b89664fb9a3cb658',
      // valid UTF-8, but made of control characters
      `0x${'00'.repeat(31)}01`,
      // zero-width spaces, which would look like an empty message
      toHex('\u200b'.repeat(5))
    ]

    expect(messages.map(getMessageAsText)).toEqual(messages.map((msg) => `Hex message:\n${msg}`))
  })
})
