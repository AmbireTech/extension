import React from 'react'

import {
  HumanizerRow,
  HumanizerStructuredVisualization,
  HumanizerVisualization
} from '@ambire-common/libs/humanizer/interfaces'

export interface Props {
  item: HumanizerStructuredVisualization
  summaryRows: HumanizerRow[]
  spenderRow?: HumanizerRow
  sizeMultiplierSize: number
  textSize: number
  hideTitle?: boolean
  dappIconSize: number
  renderValue: (valueItem: HumanizerVisualization, overrideTextSize?: number) => React.ReactNode
}

declare const MobileSummaryVisualization: React.FC<Props>

export default MobileSummaryVisualization
