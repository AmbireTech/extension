/* eslint-disable @typescript-eslint/no-floating-promises */
import React, { FC, useCallback } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Network } from '@ambire-common/interfaces/network'
import {
  isPartiallyMinedBatch,
  isReplaceableBroadcast
} from '@ambire-common/libs/accountOp/replacement'
import { AccountOpStatus } from '@ambire-common/libs/accountOp/types'
import { getBenzinUrlParams } from '@ambire-common/utils/benzin'
import CopyIcon from '@common/assets/svg/CopyIcon'
import OpenIcon from '@common/assets/svg/OpenIcon'
import RefreshIcon from '@common/assets/svg/RefreshIcon'
import { useBottomSheetSidePadding } from '@common/components/BottomSheet/BottomSheetContext'
import Button from '@common/components/Button'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import { isMobile } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import spacings, { SPACING_SM, SPACING_TY } from '@common/styles/spacings'
import { setStringAsync } from '@common/utils/clipboard'
import { openInTab } from '@common/utils/links'

import { EXPLORER_LINKS_DISABLED_TOOLTIP } from './constants'
import { getRepeatTransactionRequestParams } from './helpers'
import PendingTransactionFooter from './PendingTransactionFooter'
import getStyles from './styles'
import { SubmittedAccountOpLike } from './types'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import getExplorerLink from '@common/utils/getExplorerLink'

type Props = {
  network: Network
  size: 'sm' | 'md' | 'lg'
  rawCalls?: SubmittedAccountOpLike['calls']
  submittedAccountOp: SubmittedAccountOpLike
} & Pick<SubmittedAccountOpLike, 'txnId' | 'identifiedBy' | 'accountAddr' | 'status'>

const selectAccount = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account

const Footer: FC<Props> = ({
  network,
  txnId,
  rawCalls,
  submittedAccountOp,
  identifiedBy,
  accountAddr,
  status
}) => {
  const { styles } = useTheme(getStyles)
  const sidePadding = useBottomSheetSidePadding()
  const { bottom } = useSafeAreaInsets()
  const { addToast } = useToast()
  const { isNarrowWebLayout, isCompactLayout } = useCompactLayout()
  const { state: selectedAccount } = useController('SelectedAccountController', selectAccount)
  const { dispatch: requestsDispatch } = useController('RequestsController')
  const { t } = useTranslation()

  const { chainId } = network
  const isPendingTransaction =
    status === AccountOpStatus.Pending || status === AccountOpStatus.BroadcastedButNotConfirmed
  // the whole account op is a failure / success
  // or at least one call is a failure / success
  // means that there's at least one explorer transaction for checking
  const isMinedTransaction =
    status === AccountOpStatus.Failure ||
    status === AccountOpStatus.Success ||
    isPartiallyMinedBatch(submittedAccountOp)
  const areExplorerButtonsDisabled =
    submittedAccountOp.identifiedBy.type === 'MultipleTxns' && submittedAccountOp.calls.length > 1
  const isExternal = submittedAccountOp.activitySource === 'external'
  const isOwnTransaction = selectedAccount?.addr === accountAddr && !isExternal
  const canRepeatTransaction = !!rawCalls?.length && isOwnTransaction
  // A pending transaction sent by a relayer or a bundler can't be replaced, so it keeps the
  // usual buttons instead of Cancel and Speed up
  const showsReplacementButtons = isPendingTransaction && isReplaceableBroadcast(submittedAccountOp)
  const benzinLink = `https://explorer.ambire.com/${getBenzinUrlParams({
    txnId,
    chainId: Number(chainId),
    identifiedBy
  })}`

  const handleCopyTransaction = useCallback(() => {
    if (!chainId) {
      const message = t(
        "Can't copy the transaction link because the network information is missing."
      )
      addToast(message, { type: 'error' })

      return
    }

    setStringAsync(benzinLink)
    addToast(t('Copied to clipboard!') as string, { timeout: 2500 })
  }, [addToast, benzinLink, chainId, t])

  const handleRepeatTransaction = useCallback(() => {
    if (!rawCalls) return

    requestsDispatch({
      type: 'method',
      params: {
        method: 'build',
        args: [
          {
            type: 'calls',
            params: {
              userRequestParams: getRepeatTransactionRequestParams({
                calls: rawCalls,
                chainId: network.chainId,
                accountAddr
              })
            }
          }
        ]
      }
    })
  }, [rawCalls, requestsDispatch, network.chainId, accountAddr])

  const handleOpenExplorer = useCallback(async () => {
    const link = txnId ? getExplorerLink(network.explorerUrl, `tx/${txnId}`) : null
    if (!chainId || !link) {
      const message = t(
        "Can't open the transaction details because the transaction or network information is missing."
      )
      addToast(message, { type: 'error' })

      return
    }

    try {
      await openInTab({ url: link })
    } catch (e: any) {
      addToast(e?.message || 'Error opening explorer', { type: 'error' })
    }
  }, [txnId, addToast, chainId, network.explorerUrl, t])

  if (!showsReplacementButtons && !canRepeatTransaction && !isMinedTransaction) return null

  const buttonSize = isMobile ? 'regular' : 'smaller'

  if (showsReplacementButtons)
    return (
      <PendingTransactionFooter
        submittedAccountOp={submittedAccountOp}
        isOwnTransaction={isOwnTransaction}
      />
    )

  const openExplorerButton = (
    <View
      style={isCompactLayout ? styles.footerButtonWrapper : undefined}
      dataSet={createGlobalTooltipDataSet({
        id: `open-explorer-disabled-${submittedAccountOp.id}`,
        content: t(EXPLORER_LINKS_DISABLED_TOOLTIP),
        hidden: !areExplorerButtonsDisabled
      })}
    >
      <Button
        text={t('Open explorer')}
        type="secondary"
        onPress={handleOpenExplorer}
        size={buttonSize}
        disabled={areExplorerButtonsDisabled}
        hasBottomSpacing={false}
        style={[
          styles.footerButton,
          isMobile && { height: 46 },
          isNarrowWebLayout && {
            width: '100%',
            ...spacings.plTy,
            ...spacings.prTy,
            flexShrink: 1
          }
        ]}
        childrenPosition="left"
        testID="view-transaction-link"
      >
        <OpenIcon width={20} height={20} />
      </Button>
    </View>
  )

  const repeatButton = (
    <View
      style={isCompactLayout ? styles.footerButtonWrapper : undefined}
      dataSet={createGlobalTooltipDataSet({
        id: `repeat-disabled-${submittedAccountOp.id}`,
        content: isExternal
          ? t('Incoming transactions cannot be repeated')
          : t('Switch to this account to proceed'),
        hidden: canRepeatTransaction
      })}
    >
      <Button
        type="secondary"
        text={t('Repeat')}
        onPress={handleRepeatTransaction}
        size={buttonSize}
        hasBottomSpacing={false}
        disabled={!canRepeatTransaction}
        style={[
          styles.footerButton,
          isMobile && { height: 46 },
          !isMobile && !isNarrowWebLayout && spacings.mrTy,
          isNarrowWebLayout && {
            width: '100%',
            ...spacings.plTy,
            ...spacings.prTy,
            flexShrink: 1
          }
        ]}
        childrenPosition="left"
      >
        <RefreshIcon width={20} height={20} />
      </Button>
    </View>
  )

  const copyLinkButton = (
    <View
      dataSet={createGlobalTooltipDataSet({
        id: `copy-explorer-link-disabled-${submittedAccountOp.id}`,
        content: t(EXPLORER_LINKS_DISABLED_TOOLTIP),
        hidden: !areExplorerButtonsDisabled
      })}
    >
      <Button
        text={t('Copy link')}
        onPress={handleCopyTransaction}
        type="primary"
        size={isCompactLayout ? 'regular' : 'smaller'}
        disabled={areExplorerButtonsDisabled}
        hasBottomSpacing={false}
        style={[
          styles.footerButton,
          isNarrowWebLayout && {
            width: '100%',
            ...spacings.plTy,
            ...spacings.prTy,
            flexShrink: 1
          }
        ]}
        childrenPosition="left"
      >
        <CopyIcon width={20} height={20} />
      </Button>
    </View>
  )

  if (isCompactLayout)
    return (
      <View
        style={[
          styles.footer,
          { paddingHorizontal: sidePadding },
          isMobile && { paddingBottom: bottom || SPACING_SM }
        ]}
      >
        <View
          style={[
            styles.footerButtonsRow,
            isNarrowWebLayout && { columnGap: SPACING_TY, ...spacings.mbTy }
          ]}
        >
          {openExplorerButton}
          {repeatButton}
        </View>
        {copyLinkButton}
      </View>
    )

  return (
    <View style={[styles.footer, { paddingHorizontal: sidePadding }]}>
      <View style={styles.footerButtonsRow}>
        {openExplorerButton}
        <View style={styles.footerRightButtonsGroup}>
          {repeatButton}
          {copyLinkButton}
        </View>
      </View>
    </View>
  )
}

export default Footer
