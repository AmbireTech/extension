import React from 'react'

import Completed from '@common/components/TrackProgress/ByStatus/Completed'
import { useTranslation } from '@common/config/localization'
import usePrivacyPoolsRandomTitle, {
  PrivacyPoolsCompletedFlow
} from '@web/modules/privacy-pools/hooks/usePrivacyPoolsRandomTitle'

type Props = {
  flow: PrivacyPoolsCompletedFlow
  symbol: string | undefined
  /** None for a private transfer, as its hash is not kept */
  explorerLink?: string
}

/** Translated where shown */
const SECONDARY_TITLES: { [flow in PrivacyPoolsCompletedFlow]: string } = {
  send: 'Your {{symbol}} is on its way.',
  deposit: 'Your {{symbol}} is on its way to your Privacy Pools account.'
}

/**
 * The success outcome of a Privacy Pools transfer, or of a deposit into a Privacy Pools account
 * from a public one. Mounted only with the outcome, so that its random heading is picked anew
 * for every transfer.
 */
const PrivacyPoolsCompleted = ({ flow, symbol, explorerLink }: Props) => {
  const { t } = useTranslation()
  const title = usePrivacyPoolsRandomTitle(flow)

  return (
    <Completed
      title={title}
      titleSecondary={t(SECONDARY_TITLES[flow], { symbol: symbol || t('Token') })}
      explorerLink={explorerLink}
      openExplorerText={t('View Transfer')}
    />
  )
}

export default React.memo(PrivacyPoolsCompleted)
