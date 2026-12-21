import { ACCOUNT_PILL_HEIGHT } from '@common/components/AccountData/styles'
import flexbox from '@common/styles/utils/flexbox'

/** The dark circle behind the icon buttons of the header, as tall as the account pill next to it */
export const ROUND_BUTTON_STYLE = [
  flexbox.justifyCenter,
  flexbox.alignCenter,
  {
    borderRadius: ACCOUNT_PILL_HEIGHT / 2,
    width: ACCOUNT_PILL_HEIGHT,
    height: ACCOUNT_PILL_HEIGHT,
    backgroundColor: '#000000A3',
    borderWidth: 1,
    borderColor: '#FFFFFF1F'
  }
]
