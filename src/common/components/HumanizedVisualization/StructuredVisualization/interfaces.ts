import { HumanizerStructuredVisualization } from '@ambire-common/libs/humanizer/interfaces'

import type { TextType, TextWeight } from '@common/components/Text'

export type EditApprovalCallInfo = {
  setter: (arg: string, token: string, tokenChainId: bigint, closeModal: () => void) => void
  amount: bigint
  token: string
  callId?: string
}

export interface StructuredAddressProps {
  address: string
  chainId: bigint
  textType: TextType
}

export interface StructuredVisualizationProps {
  item: HumanizerStructuredVisualization
  chainId: bigint
  sizeMultiplierSize: number
  /** The text type of the values and the parts */
  textType: TextType
  mode?: 'summary' | 'description'
  editApprovalCallInfo?: EditApprovalCallInfo
  hideNestedRows?: boolean
  hideMobileSummaryTitle?: boolean
  isTransactionSummaryLayout?: boolean
  hasTransactionSummaryHeaderRightControl?: boolean
  dappIconSize?: number
  /**
   * Lets the transaction summary render the title and the rows into separate slots,
   * so the title stays on the dropdown arrow's line while the rows sit below it.
   */
  transactionSummarySection?: 'all' | 'title' | 'rows'
  showDescriptionTitle?: boolean
  /** The text type of the title of the detailed layout. Defaults to `textType`. */
  titleTextType?: TextType
  /** The text type of the row labels of the detailed layout. Defaults to `textType`. */
  labelTextType?: TextType
  /** The weight of the row labels of the detailed layout. */
  labelWeight?: TextWeight
  /**
   * How many levels of calls embedded in other calls are already rendered above this one.
   * Calls nested deeper than MAX_DISPLAYED_NESTED_CALLDATA_DEPTH are decoded by the
   * humanizer (so their warnings are not lost) but are not shown, because they make the
   * transaction unreadable.
   */
  nestingDepth?: number
  /** Where the visualization is shown. A deadline is shown only when signing (`default`). */
  type?: 'history' | 'benzin' | 'default'
  /** The size of an image part (e.g. an NFT). */
  imageSize?: number
}
