import { useMemo } from 'react'

import { useTranslation } from '@common/config/localization'
import type { RpcType } from '@common/modules/privacy-setup/helpers/rpc'

/** What each type of RPC is called, by who runs it */
const useRpcTypeLabels = (): Record<RpcType, string> => {
  const { t } = useTranslation()

  return useMemo(
    () => ({
      ambire: t('Ambire RPC proxy'),
      public: t('Public RPC'),
      own: t('Your RPC')
    }),
    [t]
  )
}

export default useRpcTypeLabels
