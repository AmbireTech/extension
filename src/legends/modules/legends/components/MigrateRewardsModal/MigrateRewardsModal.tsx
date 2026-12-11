import { Contract, formatEther, formatUnits, Interface, JsonRpcProvider } from 'ethers'
import React, { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { STK_WALLET, WALLET_STAKING_ADDR } from '@ambire-common/consts/addresses'
import formatDecimals from '@ambire-common/utils/formatDecimals/formatDecimals'
import CloseIcon from '@legends/components/CloseIcon'
import { ERROR_MESSAGES } from '@legends/constants/errors/messages'
import { ETHEREUM_CHAIN_ID } from '@legends/constants/networks'
import useAccountContext from '@legends/hooks/useAccountContext'
import useErc5792 from '@legends/hooks/useErc5792'
import useEscModal from '@legends/hooks/useEscModal'
import useLegendsContext from '@legends/hooks/useLegendsContext'
import usePortfolio from '@legends/hooks/usePortfolio'
import useProviderContext from '@legends/hooks/useProviderContext'
import useSwitchNetwork from '@legends/hooks/useSwitchNetwork'
import useToast from '@legends/hooks/useToast'
import { humanizeError } from '@legends/modules/legends/utils/errors/humanizeError'
import { getRewardsButtonText } from '@legends/utils/getRewardsButtonText'

import { CardFromResponse } from '../../types'
import CardActionButton from '../Card/CardAction/actions/CardActionButton'
import styles from './MigrateRewardsModal.module.scss'

interface MigrateRewardsModalProps {
  isOpen: boolean
  handleClose: () => void
  meta: CardFromResponse['meta'] | undefined
  card: CardFromResponse['card'] | undefined
}

const xWalletIface = new Interface([
  'function approve(address,uint)',
  'function balanceOf(address) view returns (uint256)',
  'function lockedShares(address) view returns (uint256)'
])

const stkWalletIface = new Interface(['function wrap(uint256)'])

const MigrateRewardsModal: React.FC<MigrateRewardsModalProps> = ({ isOpen, handleClose, meta }) => {
  const { xWalletClaimableBalance } = usePortfolio()
  const { sendCalls, getCallsStatus } = useErc5792()
  const { onLegendComplete } = useLegendsContext()

  const { addToast } = useToast()
  const { browserProvider } = useProviderContext()
  const { connectedAccount, v1Account } = useAccountContext()
  const switchNetwork = useSwitchNetwork()
  const disabledButton = Boolean(!connectedAccount || v1Account)

  const buttonText = getRewardsButtonText({
    connectedAccount,
    v1Account: !!v1Account
  })

  const [migratableXWalletBalance, setMigratableXWalletBalance] = useState<bigint | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSigning, setIsSigning] = useState(false)
  const closeModal = async () => {
    handleClose()
  }

  const getXWalletBalance = useCallback(async () => {
    if (!connectedAccount) return
    const ethereumProvider = new JsonRpcProvider('https://invictus.ambire.com/ethereum')
    const walletContract = new Contract(WALLET_STAKING_ADDR, xWalletIface, ethereumProvider)
    Promise.all([
      walletContract.balanceOf!(connectedAccount),
      walletContract.lockedShares!(connectedAccount)
    ])
      .then(([xWalletBalance, lockedShares]: [bigint, bigint]) =>
        setMigratableXWalletBalance(xWalletBalance - lockedShares)
      )
      .catch((e) => {
        console.error(e)
        addToast('Failed to get $WALLET token balance', { type: 'error' })
      })
      .finally(() => setIsLoading(false))
  }, [connectedAccount, addToast])

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    getXWalletBalance()
  }, [getXWalletBalance])

  // Close Modal on ESC
  useEscModal(isOpen, closeModal)

  const onButtonClick = useCallback(async () => {
    if (!browserProvider || !migratableXWalletBalance) return
    // as of feb 2026 this is not needed for latest v's of the extension, because the wallet_sendCalls method handles the chainId
    // but we are not removing it for now, becaus there are many users right now who have not yet updated their extension to latest
    // same applies for most other such cases in rewards
    await switchNetwork(ETHEREUM_CHAIN_ID)

    try {
      const signer = await browserProvider.getSigner()

      // Built here rather than taken from the relayer's card, so that a compromised
      // relayer can't make this button send arbitrary calls
      const migrateCalls = [
        {
          to: WALLET_STAKING_ADDR,
          value: '0',
          data: xWalletIface.encodeFunctionData('approve', [STK_WALLET, migratableXWalletBalance])
        },
        {
          to: STK_WALLET,
          value: '0',
          data: stkWalletIface.encodeFunctionData('wrap', [migratableXWalletBalance])
        }
      ]

      setIsSigning(true)

      const sendCallsIdentifier = await sendCalls(
        BigInt(ETHEREUM_CHAIN_ID),
        await signer.getAddress(),
        migrateCalls,
        false
      )

      const receipt = await getCallsStatus(sendCallsIdentifier)
      if (receipt?.transactionHash) {
        addToast('Transaction completed successfully', { type: 'success' })
        setIsSigning(false)
        getXWalletBalance()
        onLegendComplete()
        handleClose()
      }
    } catch (e: any) {
      const message = humanizeError(e, ERROR_MESSAGES.transactionProcessingFailed)
      console.error(e)
      setIsSigning(false)

      addToast(message, { type: 'error' })
    }
  }, [
    browserProvider,
    switchNetwork,
    migratableXWalletBalance,
    getCallsStatus,
    onLegendComplete,
    sendCalls,
    getXWalletBalance,
    handleClose,
    addToast
  ])

  if (!isOpen) return null

  return createPortal(
    <div className={styles.backdrop}>
      <div className={styles.wrapper}>
        <button type="button" onClick={closeModal} className={styles.closeButton}>
          <CloseIcon />
        </button>

        <div className={styles.contentWrapper}>
          <h2 className={styles.title}>Migrate xWALLET</h2>
          {migratableXWalletBalance ? (
            <div className={styles.content}>
              <div>
                <p className={styles.sectionTitle}>Your xWALLET</p>
                <div className={styles.sectionContent}>
                  <p>
                    {migratableXWalletBalance
                      ? formatDecimals(
                          Number(parseFloat(formatUnits(migratableXWalletBalance, 18))),
                          'amount'
                        )
                      : 'Loading...'}
                  </p>
                  <p className={styles.usdValue}>
                    {migratableXWalletBalance && xWalletClaimableBalance?.priceIn.length
                      ? formatDecimals(
                          xWalletClaimableBalance.priceIn![0]!.price *
                            Number(formatEther(migratableXWalletBalance)),
                          'value'
                        )
                      : 'Loading...'}{' '}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <p className={styles.noWalletTitle}>No xWALLET found</p>
          )}

          {meta?.hasAlreadyMigrated && (
            <div className={styles.alreadyMigratedWarning}>
              If you confirm unstaking your stkWALLET tokens, the amount won&apos;t be counted to
              your overall stkWALLET score.
            </div>
          )}
          <CardActionButton
            onButtonClick={onButtonClick}
            buttonText={disabledButton ? buttonText : 'Migrate xWALLET'}
            className={styles.button}
            disabled={disabledButton || isSigning || isLoading}
          />
        </div>
      </div>
    </div>,
    document.getElementById('modal-root') as HTMLElement
  )
}

export default MigrateRewardsModal
