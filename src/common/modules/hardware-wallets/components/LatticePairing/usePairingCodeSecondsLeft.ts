import { useEffect, useState } from 'react'

import { PAIRING_CODE_LIFETIME_MS } from '@common/modules/hardware-wallets/controllers/LatticeController/latticePairing'

const SECOND_MS = 1000
const CODE_LIFETIME_SECONDS = PAIRING_CODE_LIFETIME_MS / SECOND_MS

/**
 * Seconds until the code shown since `codeShownAt` expires, at `now`. At most the code's lifetime,
 * as `now` can be from before the code was shown, until the countdown reads the time again
 */
const getSecondsLeft = (codeShownAt: number | null, now: number) => {
  if (!codeShownAt) return 0

  const msLeft = codeShownAt + PAIRING_CODE_LIFETIME_MS - now
  return Math.min(CODE_LIFETIME_SECONDS, Math.max(0, Math.ceil(msLeft / SECOND_MS)))
}

/**
 * Seconds until the pairing code shown since `codeShownAt` expires, ticking down. 0 when none is
 * shown. Each new code starts its own countdown
 */
const usePairingCodeSecondsLeft = (codeShownAt: number | null) => {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!codeShownAt) return

    let interval: ReturnType<typeof setInterval> | undefined
    const tick = () => {
      const time = Date.now()
      setNow(time)
      if (!getSecondsLeft(codeShownAt, time)) clearInterval(interval)
    }
    // Right away too, as `now` is from before this code was shown when it is a new one
    const firstTick = setTimeout(tick, 0)
    interval = setInterval(tick, SECOND_MS)
    return () => {
      clearTimeout(firstTick)
      clearInterval(interval)
    }
  }, [codeShownAt])

  return getSecondsLeft(codeShownAt, now)
}

export default usePairingCodeSecondsLeft
