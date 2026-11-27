import { LIFI_EXPLORER_URL } from '@ambire-common/services/lifi/consts'
import { APP_VERSION } from '@common/config/env'
import { BUNGEE_API_KEY, COWSWAP_API_KEY, RELAYER_URL, UNISWAP_API_KEY, VELCRO_URL } from '@env'
import { MOBILE_CRITICAL_CONTROLLERS } from '@mobile/constants/criticalControllers'

import type { ControllerHostConfig } from './controllerHost'

/** The one config the controllers are built with, by the UI or by a background task */
export const CONTROLLER_HOST_CONFIG: ControllerHostConfig = {
  APP_VERSION,
  RELAYER_URL,
  COWSWAP_API_KEY,
  VELCRO_URL,
  LIFI_EXPLORER_URL,
  BUNGEE_API_KEY,
  criticalControllers: MOBILE_CRITICAL_CONTROLLERS,
  UNISWAP_API_KEY
}
