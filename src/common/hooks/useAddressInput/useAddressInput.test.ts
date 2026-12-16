import React, { useCallback, useState, useSyncExternalStore } from 'react'
import TestRenderer, { act } from 'react-test-renderer'

import { DomainsController } from '@ambire-common/controllers/domains/domains'
import { AddressState, AddressStateOptional } from '@ambire-common/interfaces/domains'
import { OffchainNameError } from '@ambire-common/services/ensDomains/ensDomains'

import useAddressInput from './useAddressInput'

// Lets `act` wait for the updates the hook makes after a controller call
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/** The state the UI has, which is a copy of the last one the controller sent, as in the extension */
let mockUiState: any
let mockAreOffchainNamesOn: boolean
/** Kept the same between reads, as the store requires */
const mockFlagsStates: Record<string, any> = {
  true: { flags: { domainsCcipRead: true } },
  false: { flags: { domainsCcipRead: false } }
}
let mockSubscribers: Set<() => void>
let mockDispatch: (action: any) => void

jest.mock('@common/config/localization', () => ({
  useTranslation: () => ({ t: (s: string) => s })
}))
jest.mock('@common/hooks/useController', () => ({
  __esModule: true,
  default: function useController(name: string, selector = (state: any) => state) {
    const state = selector(
      useSyncExternalStore(
        (onChange) => {
          mockSubscribers.add(onChange)
          return () => mockSubscribers.delete(onChange)
        },
        () =>
          name === 'FeatureFlagsController'
            ? mockFlagsStates[`${mockAreOffchainNamesOn}`]
            : mockUiState
      )
    )
    return { state, dispatch: mockDispatch }
  }
}))

const ADDRESSES: Record<string, string> = {
  'geek.wei': '0xA5C39a4DdB62038a58c00570519Cd0E9922D4968',
  'ross.wei': '0x1C0Aa8cCD568d90d61659F060D1bFb1e6f855A20'
}
const RESOLVE_TIME_MS = 1000
/** Enough for the debounce, the lookup and the messages between the controller and the UI */
const SETTLE_TIME_MS = 3000

const EMPTY: AddressState = {
  fieldValue: '',
  resolvedAddress: '',
  resolvedAddressType: null,
  isDomainResolving: false
}

const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms))

describe('useAddressInput with several fields on the screen', () => {
  let areAvatarsOn: boolean
  let resolve: jest.Mock
  let controller: DomainsController
  let renderer: TestRenderer.ReactTestRenderer | undefined

  beforeEach(() => {
    jest.useFakeTimers()
    areAvatarsOn = true
    mockAreOffchainNamesOn = true
    resolve = jest.fn(async (name: string, _ctx: unknown, options: { resolveAvatar: boolean }) => {
      await new Promise((done) => {
        setTimeout(done, RESOLVE_TIME_MS)
      })
      return {
        address: ADDRESSES[name] ?? '',
        avatar: options.resolveAvatar ? `${name}.png` : null,
        expiry: null
      }
    })
    const wns = {
      id: 'wns',
      label: 'WNS',
      isFallback: true,
      capabilities: { reverse: true, avatar: true, expiry: false },
      matches: () => true,
      normalize: (name: string) => name,
      // No network, so the check against a second source is skipped
      requiredChainId: () => undefined,
      resolve: (name: string, ctx: any, options: any) =>
        ctx.getProvider('1') ? resolve(name, ctx, options) : Promise.resolve(null),
      reverse: async () => ({}),
      getAvatar: async () => null
    }
    controller = new DomainsController({
      providers: { '1': {} as any },
      resolvers: [wns as any],
      featureFlags: {
        isFeatureEnabled: (flag: string) => {
          if (flag === 'domainsCcipRead') return mockAreOffchainNamesOn
          return flag !== 'domainsAvatars' || areAvatarsOn
        },
        onUpdate: () => () => {}
      } as any,
      getNetwork: () => ({ disabled: false }) as any
    })
    const copyState = () => JSON.parse(JSON.stringify(controller))
    mockUiState = copyState()
    mockSubscribers = new Set()
    controller.onUpdate(() => {
      mockUiState = copyState()
      mockSubscribers.forEach((onChange) => onChange())
    })
    mockDispatch = ({ params }) => {
      void (controller as any)[params.method](...params.args)
    }
  })

  afterEach(() => {
    act(() => renderer?.unmount())
    renderer = undefined
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  const renderFields = (count: number) => {
    let fields: (AddressState & { id: number })[] = []
    let setFields: React.Dispatch<React.SetStateAction<typeof fields>> = () => {}
    const messages: Record<number, string[]> = {}
    const validationIds: Record<number, string | undefined> = {}

    const Field = ({ index, id }: { index: number; id: number }) => {
      const setAddressState = useCallback(
        (next: AddressStateOptional) =>
          // Like a form, it writes to the position, whichever field is there
          setFields((prev) => {
            const nextFields = [...prev]
            nextFields[index] = { ...(prev[index] ?? { ...EMPTY, id: -1 }), ...next }
            return nextFields
          }),
        [index]
      )
      const { validation } = useAddressInput({ addressState: fields[index]!, setAddressState })
      validationIds[id] = validation.id
      const shown = (messages[id] ||= [])
      if (shown[shown.length - 1] !== validation.message) shown.push(validation.message)
      return null
    }
    const Form = () => {
      ;[fields, setFields] = useState(() =>
        Array.from({ length: count }, (_, id) => ({ ...EMPTY, id }))
      )
      return React.createElement(
        React.Fragment,
        null,
        fields.map(({ id }, index) => React.createElement(Field, { key: id, id, index }))
      )
    }
    act(() => {
      renderer = TestRenderer.create(React.createElement(Form))
    })

    return {
      fields: () => fields,
      addresses: () => fields.map(({ resolvedAddress }) => resolvedAddress),
      /** Every message a field has shown, in order. A repeated one means that the field flashed */
      messages: (id: number) => messages[id],
      validationId: (id: number) => validationIds[id],
      type: (index: number, fieldValue: string) =>
        act(() =>
          setFields((prev) => prev.map((f, i) => (i === index ? { ...f, fieldValue } : f)))
        ),
      remove: (index: number) => act(() => setFields((prev) => prev.filter((_, i) => i !== index)))
    }
  }

  const resolvedNames = () => resolve.mock.calls.map(([name]) => name)

  it('resolves each name once, in its own field, and then stays still', async () => {
    const form = renderFields(3)
    form.type(0, 'geek.wei')
    await wait(500)
    form.type(1, 'ross.wei')
    await wait(SETTLE_TIME_MS)

    expect(form.addresses()).toEqual([ADDRESSES['geek.wei'], ADDRESSES['ross.wei'], ''])
    expect(resolvedNames()).toEqual(['geek.wei', 'ross.wei'])

    // Updates about other accounts must not start anything
    const settled = form.fields()
    for (let i = 0; i < 20; i++) {
      void controller.reverseLookup(`0x${String(i + 1).padStart(40, '0')}`)
      void controller.forceEmitUpdate()
      await wait(SETTLE_TIME_MS)
    }

    expect(resolvedNames()).toHaveLength(2)
    expect(form.fields()).toBe(settled)
    expect(form.messages(0)).toEqual(['', 'Resolving domain...', 'Valid WNS domain'])
    expect(form.messages(1)).toEqual(['', 'Resolving domain...', 'Valid WNS domain'])
    expect(form.messages(2)).toEqual([''])
  })

  it('resolves the same name typed in two fields with one request', async () => {
    const form = renderFields(2)
    form.type(0, 'geek.wei')
    form.type(1, 'geek.wei')
    await wait(SETTLE_TIME_MS)

    expect(form.addresses()).toEqual([ADDRESSES['geek.wei'], ADDRESSES['geek.wei']])
    expect(resolvedNames()).toEqual(['geek.wei'])
  })

  it('does not disturb a resolved field when its name is typed in another one', async () => {
    const form = renderFields(2)
    form.type(0, 'geek.wei')
    await wait(SETTLE_TIME_MS)
    form.type(1, 'geek.wei')
    await wait(SETTLE_TIME_MS)

    expect(form.addresses()).toEqual([ADDRESSES['geek.wei'], ADDRESSES['geek.wei']])
    expect(resolvedNames()).toHaveLength(2)
    expect(form.messages(0)).toEqual(['', 'Resolving domain...', 'Valid WNS domain'])
  })

  it('asks again for a name typed again, so it gets the avatar once avatars are on', async () => {
    areAvatarsOn = false
    const form = renderFields(1)
    form.type(0, 'geek.wei')
    await wait(SETTLE_TIME_MS)
    expect(controller.domains[ADDRESSES['geek.wei']!]?.avatar).toBeNull()

    areAvatarsOn = true
    form.type(0, '')
    await wait(SETTLE_TIME_MS)
    form.type(0, 'geek.wei')
    await wait(SETTLE_TIME_MS)

    expect(controller.domains[ADDRESSES['geek.wei']!]?.avatar).toBe('geek.wei.png')
    expect(form.addresses()).toEqual([ADDRESSES['geek.wei']])
  })

  it('shows a failure once without retrying, and asks again when the name is typed again', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    resolve.mockRejectedValueOnce(new Error('rpc down'))
    const form = renderFields(1)
    form.type(0, 'geek.wei')
    await wait(SETTLE_TIME_MS * 5)
    expect(resolvedNames()).toHaveLength(1)
    expect(form.messages(0)!.at(-1)).toContain('Failed to resolve')

    form.type(0, '')
    await wait(SETTLE_TIME_MS)
    form.type(0, 'geek.wei')
    await wait(SETTLE_TIME_MS)

    expect(form.addresses()).toEqual([ADDRESSES['geek.wei']])
  })

  it('resolves a name stored offchain once its requests are turned on, without typing it again', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    const resolveOnchain = resolve.getMockImplementation()!
    resolve.mockImplementation(async (name, ctx, options) => {
      if (!ctx.ccipRead) throw new OffchainNameError()
      return resolveOnchain(name, ctx, options)
    })
    mockAreOffchainNamesOn = false
    const form = renderFields(1)
    form.type(0, 'geek.wei')
    await wait(SETTLE_TIME_MS * 5)
    expect(form.validationId(0)).toBe('name_stored_offchain')
    expect(form.addresses()).toEqual([''])
    expect(resolvedNames()).toHaveLength(1)

    mockAreOffchainNamesOn = true
    act(() => mockSubscribers.forEach((onChange) => onChange()))
    await wait(SETTLE_TIME_MS * 5)

    expect(form.addresses()).toEqual([ADDRESSES['geek.wei']])
    expect(form.validationId(0)).toBeUndefined()
    expect(resolvedNames()).toHaveLength(2)
  })

  it('ignores the result of a name that was replaced while it resolved', async () => {
    const form = renderFields(1)
    form.type(0, 'geek.wei')
    await wait(500)
    form.type(0, 'ross.wei')
    await wait(900)
    expect(form.addresses()).toEqual([''])
    expect(form.fields()[0]!.fieldValue).toBe('ross.wei')

    await wait(SETTLE_TIME_MS)
    expect(form.addresses()).toEqual([ADDRESSES['ross.wei']])
  })

  it('puts the result in the right field when one above it is removed while it resolves', async () => {
    const form = renderFields(2)
    form.type(0, 'ross.wei')
    form.type(1, 'geek.wei')
    // The result arrives right after the removal, before the moved field asks again
    await wait(1200)
    form.remove(0)
    await wait(SETTLE_TIME_MS)

    expect(form.fields()).toHaveLength(1)
    expect(form.fields()[0]).toMatchObject({
      fieldValue: 'geek.wei',
      resolvedAddress: ADDRESSES['geek.wei'],
      isDomainResolving: false
    })
  })
})
