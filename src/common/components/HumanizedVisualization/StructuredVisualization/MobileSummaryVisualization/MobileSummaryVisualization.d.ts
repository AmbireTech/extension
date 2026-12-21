import React from 'react'

import {
  HumanizerRow,
  HumanizerStructuredVisualization,
  HumanizerVisualization
} from '@ambire-common/libs/humanizer/interfaces'

import type { TextType } from '@common/components/Text'

export interface Props {
  item: HumanizerStructuredVisualization
  summaryRows: HumanizerRow[]
  spenderRow?: HumanizerRow
  sizeMultiplierSize: number
  hideTitle?: boolean
  dappIconSize: number
  renderValue: (valueItem: HumanizerVisualization, overrideTextType?: TextType) => React.ReactNode
}

declare const MobileSummaryVisualization: React.FC<Props>

export default MobileSummaryVisualization
