import { useMemo } from 'react'

import { WARNINGS } from '@ambire-common/consts/signAccountOp/errorHandling'
import { DAPP_VERIFICATION_BANNER_IDS } from '@ambire-common/interfaces/dapp'
import { ADDRESS_CHECK_BANNER_IDS } from '@ambire-common/interfaces/phishing'

type ButtonType = 'dangerFilled' | 'primary'

export default function useDappVerificationHoldButtonType(
  banners?: Array<{ id: string }> | null
): ButtonType {
  return useMemo(() => {
    const safeBanners = banners || []

    if (
      safeBanners.some(
        (banner) =>
          banner.id === DAPP_VERIFICATION_BANNER_IDS.BLACKLISTED ||
          banner.id === ADDRESS_CHECK_BANNER_IDS.BLACKLISTED ||
          banner.id === WARNINGS.incomingTokenCannotBeSold.id
      )
    )
      return 'dangerFilled'

    return 'primary'
  }, [banners])
}
