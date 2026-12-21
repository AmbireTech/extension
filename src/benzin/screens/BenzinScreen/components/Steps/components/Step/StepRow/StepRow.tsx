import { FC, ReactNode } from 'react'
import { View } from 'react-native'

import { IS_MOBILE_UP_BENZIN_BREAKPOINT } from '@benzin/screens/BenzinScreen/styles'
import Spinner from '@common/components/Spinner'
import Text from '@common/components/Text'
import spacings, { SPACING_MI, SPACING_TY } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

export interface StepRowProps {
  label: string
  value?: string
  renderValue?: () => ReactNode
  isValueSmall?: boolean
  error?: boolean
  collapsedByDefault?: boolean
}

const StepRow: FC<StepRowProps> = ({ label, value, renderValue, isValueSmall, error }) => (
  <View
    style={
      IS_MOBILE_UP_BENZIN_BREAKPOINT
        ? [
            flexbox.directionRow,
            flexbox.alignCenter,
            flexbox.justifySpaceBetween,
            spacings.mbTy,
            { rowGap: SPACING_MI }
          ]
        : [
            flexbox.directionRow,
            flexbox.alignCenter,
            flexbox.justifySpaceBetween,
            flexbox.wrap,
            spacings.mbTy,
            { columnGap: SPACING_TY, rowGap: SPACING_MI }
          ]
    }
    key={label}
  >
    <View
      style={[flexbox.directionRow, flexbox.alignCenter, flexbox.wrap, { columnGap: SPACING_TY }]}
    >
      <Text
        appearance={error ? 'errorText' : 'secondaryText'}
        fontSize={IS_MOBILE_UP_BENZIN_BREAKPOINT ? 14 : 12}
      >
        {label}
        {!IS_MOBILE_UP_BENZIN_BREAKPOINT && ':'}
      </Text>
    </View>
    {value && (
      <Text
        appearance={
          error ? 'errorText' : IS_MOBILE_UP_BENZIN_BREAKPOINT ? 'secondaryText' : 'primaryText'
        }
        fontSize={!isValueSmall || !IS_MOBILE_UP_BENZIN_BREAKPOINT ? 14 : 12}
        selectable
      >
        {value === 'loading' ? <Spinner style={{ width: 18, height: 18 }} /> : value}
      </Text>
    )}
    {renderValue && renderValue()}
  </View>
)

export default StepRow
