import React from 'react'

import useStatusBannerHaptics from '@common/modules/dashboard/hooks/useStatusBannerHaptics'

/**
 * Renders nothing. Its own component, so the banner updates it listens to re-render only
 * this and not the whole dashboard.
 */
const StatusBannerHaptics = () => {
  useStatusBannerHaptics()

  return null
}

export default React.memo(StatusBannerHaptics)
