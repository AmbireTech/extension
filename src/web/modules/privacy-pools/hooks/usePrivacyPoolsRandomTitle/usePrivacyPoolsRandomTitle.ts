import { useState } from 'react'

import { useTranslation } from '@common/config/localization'

/** A transfer from a Privacy Pools account, or a deposit into one from a public account */
export type PrivacyPoolsCompletedFlow = 'send' | 'deposit'

/** Translated where shown */
const TITLES: { [flow in PrivacyPoolsCompletedFlow]: [string, ...string[]] } = {
  send: [
    'Transfer in motion.',
    'Signed and on its way.',
    'Mission accomplished!',
    'Whoosh!',
    'Beep boop. Done!'
  ],
  deposit: ['Privacy loading…', 'Privacy is normal.', 'Whoosh!', 'Beep boop. Done!']
}

/**
 * A heading for a sent Privacy Pools transfer or deposit, picked at random once per mount. Call it
 * from a component mounted with the outcome, so that every transfer gets a new one.
 */
const usePrivacyPoolsRandomTitle = (flow: PrivacyPoolsCompletedFlow) => {
  const { t } = useTranslation()
  const titles = TITLES[flow]
  const [titleIndex] = useState(() => Math.floor(Math.random() * titles.length))

  return t(titles[titleIndex] ?? titles[0])
}

export default usePrivacyPoolsRandomTitle
