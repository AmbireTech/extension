import { toUtf8String } from 'ethers'

import { Hex } from '@ambire-common/interfaces/hex'

/** Line breaks and tabs are readable, other control and invisible characters are not */
const isReadableCharacter = (char: string): boolean =>
  ['\n', '\r', '\t'].includes(char) || !/\p{C}/u.test(char)

const getMessageAsText = (msg: Hex): string => {
  try {
    const characters = [...toUtf8String(msg)]

    const expectedPortionOfValidChars = 0.9
    const numberOfValidCharacters = characters.filter(isReadableCharacter).length

    if (characters.length * expectedPortionOfValidChars <= numberOfValidCharacters) {
      return characters.join('')
    }
  } catch {
    // The conversion failing is not something problematic, bad or unexpected.
    // This function works on 'best effort' and is not critical,
    // therefore we do not really care about the exception.
  }

  return `Hex message:\n${msg}`
}
interface TypedMessageVisualization {
  type: 'key' | 'value'
  value: any
  isArrayItem?: boolean
  n: number
  path: string
}
const simplifyTypedMessage = (value: any, n = 0, path = '/'): TypedMessageVisualization[] => {
  const res: TypedMessageVisualization[] = []
  if (Array.isArray(value)) {
    value.forEach((i, index) => {
      res.push(
        ...simplifyTypedMessage(i, n + 1, `${path}/[${index}]`).map((v) => ({
          ...v,
          isArrayItem: true
        }))
      )
    })
    return res
  }
  if (value && typeof value === 'object') {
    Object.keys(value).forEach((k) => {
      res.push({ type: 'key', value: k, n, path })
      res.push(...simplifyTypedMessage(value[k], n + 1, `${path}.${k}`))
    })
    return res
  }
  return [{ type: 'value', value, n, path }]
}

export { getMessageAsText, simplifyTypedMessage }
