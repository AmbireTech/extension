import { SCREEN_MARGIN, SPACING_SM } from '@common/styles/spacings'
import { getUiType } from '@common/utils/uiType'

/**
 * The dashboard's side edge: the phone's 16 in every phone-sized view, and 12 inside the extension
 * tab's 46 card, where the 34 header card is concentric with it (34 + 12).
 */
export const DASHBOARD_EDGE = getUiType().isTab ? SPACING_SM : SCREEN_MARGIN

/** Lines the dashboard's header card, tabs, banners and lists up on `DASHBOARD_EDGE` */
export const DASHBOARD_EDGE_STYLE = { paddingHorizontal: DASHBOARD_EDGE }
