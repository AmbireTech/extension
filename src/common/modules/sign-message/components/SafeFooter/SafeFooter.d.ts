import { GestureResponderEvent } from 'react-native'

import { Account } from '@ambire-common/interfaces/account'
import { Key } from '@ambire-common/interfaces/keystore'

type Props = {
  account: Account
  onSign?: (signingKeyAddr: Key['addr'], _chosenSigningKeyType: Key['type']) => void
  isSignLoading: boolean
  signingKeyAddr: string | null
  chainId: string
  signed: string[]
  importedKeys: Key[]
  threshold: number
  isSignDisabled: boolean
  /** Replaces the sign button's label while the message can't be signed yet */
  notReadyButtonText: string | null
  /** Whether the safety banners have to be held for before the owners can sign */
  shouldHoldToProceed: boolean
  holdToProceedButtonType: 'dangerFilled' | 'warning' | 'primary'
  /** Changes whenever the warnings change, so that a hold has to start over */
  holdToProceedKey: string
  onAcknowledgeBanners: () => void
  onReject: (event: GestureResponderEvent) => void
}

declare const SafeFooter: React.FC<Props>
export default SafeFooter
