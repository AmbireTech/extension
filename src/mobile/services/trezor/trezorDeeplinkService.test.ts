import TrezorConnect from '@trezor/connect-mobile'

import trezorDeeplinkService from './trezorDeeplinkService'

jest.mock('react-native', () => ({
  Linking: { addEventListener: jest.fn(), openURL: jest.fn() }
}))

jest.mock('@trezor/connect-mobile', () => ({
  __esModule: true,
  default: { init: jest.fn(), ethereumGetAddress: jest.fn() }
}))

const respondWith = (response: unknown) =>
  (TrezorConnect.ethereumGetAddress as jest.Mock).mockResolvedValueOnce(response)

describe('trezorDeeplinkService failure normalization', () => {
  it('passes successful responses through untouched', async () => {
    const response = { success: true, payload: { address: '0x1' } }
    respondWith(response)
    expect(await trezorDeeplinkService.ethereumGetAddress({})).toBe(response)
  })

  it('moves a Suite failure payload to `error`', async () => {
    respondWith({ success: false, payload: { error: 'Forbidden key path', code: 'Failure' } })
    expect(await trezorDeeplinkService.ethereumGetAddress({})).toEqual({
      success: false,
      error: { message: 'Forbidden key path', code: 'Failure' }
    })
  })

  it('treats an empty Suite failure as a cancellation', async () => {
    respondWith({ success: false, payload: {} })
    expect(await trezorDeeplinkService.ethereumGetAddress({})).toEqual({
      success: false,
      error: { message: 'The request was cancelled in Trezor Suite.', code: undefined }
    })
  })

  it('keeps the reason of our own cancel', async () => {
    respondWith({ id: '1', payload: { success: false, error: 'Sign request cancelled by user' } })
    expect(await trezorDeeplinkService.ethereumGetAddress({})).toEqual({
      success: false,
      error: { message: 'Sign request cancelled by user', code: undefined }
    })
  })

  it('handles a string error from a malformed deep link', async () => {
    respondWith({ success: false, error: 'Error parsing deeplink params.' })
    expect(await trezorDeeplinkService.ethereumGetAddress({})).toEqual({
      success: false,
      error: { message: 'Error parsing deeplink params.', code: undefined }
    })
  })
})
