import { SCREEN_MARGIN } from '@common/styles/spacings'

/**
 * The dashboard's side edge: the screen's 16 in every view, the extension tab's card included, so
 * its header card lines up with the account header of the screens it opens
 */
export const DASHBOARD_EDGE = SCREEN_MARGIN

/** Lines the dashboard's header card, tabs, banners and lists up on `DASHBOARD_EDGE` */
export const DASHBOARD_EDGE_STYLE = { paddingHorizontal: DASHBOARD_EDGE }
