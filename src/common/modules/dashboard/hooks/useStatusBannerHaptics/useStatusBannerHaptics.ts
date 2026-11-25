import { useEffect, useRef } from 'react'

import { useScreenFocusStore } from '@common/contexts/screenFocusContext'
import useController from '@common/hooks/useController'
import { HapticMoment, playHaptic } from '@common/services/haptics'

import type { Banner } from '@ambire-common/interfaces/banner'
import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectSwapAndBridgeBanners = (state: AllControllersMappingType['SwapAndBridgeController']) =>
  state.banners
const selectActivityBanners = (state: AllControllersMappingType['ActivityController']) =>
  state.banners
const selectAccountAddr = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account?.addr

// The dashboard stops receiving updates while it is not the screen on top, and reads the
// state again when it comes back. What changed meanwhile was not seen live, so it is skipped.
const FOCUS_CATCH_UP_MS = 1000

const HAPTIC_BY_FINISHED_BANNER_TYPE: Partial<Record<Banner['type'], HapticMoment>> = {
  success: 'success',
  error: 'error',
  warning: 'warning'
}

// When several things finish in the same update, the one that needs the most attention plays
const HAPTIC_PRIORITY: HapticMoment[] = ['error', 'warning', 'success']

/** A key that changes when the failed banner names a different set of failed transactions */
const getFailedOpsKey = (banner: Banner) =>
  (banner.meta?.accountOpsDataForNextUpdate || [])
    .map(({ timestamp }: { timestamp: number }) => timestamp)
    .join(',')

const getSwapAndBridgeHaptics = (
  banners: Banner[],
  previousTypes: Map<Banner['id'], Banner['type']>
) =>
  banners
    .filter((banner) => previousTypes.get(banner.id) === 'info')
    .map((banner) => HAPTIC_BY_FINISHED_BANNER_TYPE[banner.type])
    .filter((moment): moment is HapticMoment => !!moment)

const getFailedTransactionHaptics = (
  banners: Banner[],
  previousFailedKeys: Map<Banner['id'], string>,
  accountAddr?: string
): HapticMoment[] =>
  banners
    .filter(
      (banner) =>
        banner.category === 'failed-acc-ops' &&
        banner.meta?.accountAddr === accountAddr &&
        previousFailedKeys.get(banner.id) !== getFailedOpsKey(banner)
    )
    .map(() => 'error')

/**
 * Plays a haptic when something the user started finishes while they are on the dashboard:
 * a swap or bridge banner leaving "in progress", or a transaction failing after it was sent.
 * Only for changes seen live, never for the state the dashboard opens or comes back with.
 */
const useStatusBannerHaptics = () => {
  const screenFocus = useScreenFocusStore()
  const { state: swapAndBridgeBanners = [] } = useController(
    'SwapAndBridgeController',
    selectSwapAndBridgeBanners
  )
  const { state: activityBanners = [] } = useController('ActivityController', selectActivityBanners)
  const { state: accountAddr } = useController('SelectedAccountController', selectAccountAddr)

  const previousSwapTypesRef = useRef<Map<Banner['id'], Banner['type']> | null>(null)
  const previousFailedKeysRef = useRef<Map<Banner['id'], string> | null>(null)
  const isCatchingUpRef = useRef(false)

  useEffect(() => {
    let catchUpTimeout: ReturnType<typeof setTimeout> | undefined

    const unsubscribe = screenFocus.subscribe(() => {
      if (!screenFocus.isFocused.current) return

      isCatchingUpRef.current = true
      clearTimeout(catchUpTimeout)
      catchUpTimeout = setTimeout(() => {
        isCatchingUpRef.current = false
      }, FOCUS_CATCH_UP_MS)
    })

    return () => {
      unsubscribe()
      clearTimeout(catchUpTimeout)
    }
  }, [screenFocus])

  useEffect(() => {
    const previousSwapTypes = previousSwapTypesRef.current
    const previousFailedKeys = previousFailedKeysRef.current

    previousSwapTypesRef.current = new Map(swapAndBridgeBanners.map((b) => [b.id, b.type]))
    previousFailedKeysRef.current = new Map(
      activityBanners
        .filter((b) => b.category === 'failed-acc-ops')
        .map((b) => [b.id, getFailedOpsKey(b)])
    )

    // The first state is what the dashboard opened with, not a change
    if (!previousSwapTypes || !previousFailedKeys) return
    if (!screenFocus.isFocused.current || isCatchingUpRef.current) return

    const moments = [
      ...getSwapAndBridgeHaptics(swapAndBridgeBanners, previousSwapTypes),
      ...getFailedTransactionHaptics(activityBanners, previousFailedKeys, accountAddr)
    ]
    const moment = HAPTIC_PRIORITY.find((candidate) => moments.includes(candidate))
    if (moment) playHaptic(moment)
  }, [accountAddr, activityBanners, screenFocus, swapAndBridgeBanners])
}

export default useStatusBannerHaptics
