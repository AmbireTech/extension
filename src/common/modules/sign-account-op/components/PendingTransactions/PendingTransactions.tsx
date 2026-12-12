import React, { FC, useMemo } from 'react'
import { View } from 'react-native'

import { WARNINGS } from '@ambire-common/consts/signAccountOp/errorHandling'
import { Hex } from '@ambire-common/interfaces/hex'
import { Network } from '@ambire-common/interfaces/network'
import { ISignAccountOpController } from '@ambire-common/interfaces/signAccountOp'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useController from '@common/hooks/useController'
import PendingTransactionsSkeleton from '@common/modules/sign-account-op/components/PendingTransactions/PendingTransactionsSkeleton'
import SafetyChecksBanner from '@common/modules/sign-account-op/components/SafetyChecksBanner'
import TransactionSummary from '@common/modules/sign-account-op/components/TransactionSummary'
import spacings from '@common/styles/spacings'
import DelegationHumanization from '@web/components/DelegationHumanization'

const BANNERS_SHOWN_ON_SIMULATION = [
  WARNINGS.significantBalanceDecrease.id,
  WARNINGS.incomingTokenCannotBeSold.id,
  WARNINGS.incomingTokenHighSellFee.id
]

interface Props {
  network?: Network
  setDelegation?: boolean
  delegatedContract?: Hex | null
  hideDeleteIcon?: boolean
  signAccountOpState?: ISignAccountOpController | null
  size?: 'sm' | 'md' | 'lg'
}

const PendingTransactions: FC<Props> = ({
  network,
  setDelegation,
  delegatedContract,
  hideDeleteIcon,
  signAccountOpState,
  size = 'lg'
}) => {
  const controllerSignAccountOpState = useController('SignAccountOpController').state
  const { isCompactLayout } = useCompactLayout()
  const { humanization, banners } = signAccountOpState || controllerSignAccountOpState || {}

  // The significant balance decrease warning is shown on the simulation's "Assets out" card, and
  // the incoming token sale warnings on its "Assets in" card
  const visibleBanners = useMemo(
    () => banners?.filter((banner) => !BANNERS_SHOWN_ON_SIMULATION.includes(banner.id)),
    [banners]
  )

  return (
    <View style={isCompactLayout ? spacings.mbSm : spacings.mbMd}>
      {!!visibleBanners && !!visibleBanners.length && (
        <View style={spacings.mbTy}>
          {visibleBanners.map((banner) => (
            <SafetyChecksBanner
              key={banner.id}
              type={banner.type}
              title={banner.title}
              text={banner.text}
              secondaryText={banner.secondaryText}
              trustableDappUrls={banner.trustableDappUrls}
              style={spacings.mbTy}
            />
          ))}
        </View>
      )}
      {setDelegation !== undefined ? (
        <DelegationHumanization
          setDelegation={setDelegation}
          delegatedContract={delegatedContract}
        />
      ) : network && humanization?.length ? (
        humanization.map((call, i) => (
          <TransactionSummary
            key={call.id}
            style={i !== (humanization?.length || 0) - 1 ? spacings.mbTy || {} : {}}
            call={call}
            chainId={network.chainId}
            index={i}
            hideDeleteIcon={hideDeleteIcon}
            size={size}
          />
        ))
      ) : (
        <PendingTransactionsSkeleton />
      )}
    </View>
  )
}

export default React.memo(PendingTransactions)
