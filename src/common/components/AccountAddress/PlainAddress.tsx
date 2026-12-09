import React, { FC, useMemo } from 'react'

import shortenAddress from '@ambire-common/utils/shortenAddress'
import AddressSegments from '@common/components/AccountAddress/AddressSegments'
import getSearchHighlightSegments from '@common/components/AccountAddress/getSearchHighlightSegments'
import HighlightedPlainAddress from '@common/components/AccountAddress/HighlightedPlainAddress'
import useShouldShowFullAddressOnWeb from '@common/components/AccountAddress/useShouldShowFullAddressOnWeb'
import Text from '@common/components/Text'
import { isMobile } from '@common/config/env'
import spacings from '@common/styles/spacings'
import { getAddressSearchMatch } from '@common/utils/search'

interface Props {
  maxLength: number
  address: string
  containerWidth?: number | null
  style?: any
  hideParentheses?: boolean
  fontSize?: number
  withWrap?: boolean
  highlight?: {
    prefix: number
    suffix: number
    color: 'errorText'
    differingFrom?: string
  }
  /** A list search, whose match at the start or the end of the address is shown in bold */
  searchToHighlight?: string
}

const PlainAddress: FC<Props> = ({
  style,
  maxLength,
  address,
  containerWidth,
  hideParentheses,
  fontSize = 12,
  withWrap = false,
  highlight,
  searchToHighlight
}) => {
  const { shouldShowFullAddressOnWeb, isNarrowWebLayout, effectiveMaxLength } =
    useShouldShowFullAddressOnWeb(maxLength, containerWidth)
  const shownAddress = shouldShowFullAddressOnWeb
    ? address
    : shortenAddress(address, effectiveMaxLength)

  const searchHighlightSegments = useMemo(() => {
    const searchMatch = searchToHighlight ? getAddressSearchMatch(address, searchToHighlight) : null

    return searchMatch ? getSearchHighlightSegments(address, shownAddress, searchMatch) : null
  }, [address, shownAddress, searchToHighlight])

  if (highlight) {
    return (
      <HighlightedPlainAddress
        address={address}
        highlight={highlight}
        hideParentheses={hideParentheses}
        fontSize={fontSize}
        style={style}
        withWrap={withWrap}
      />
    )
  }

  return (
    <Text
      fontSize={fontSize}
      appearance="secondaryText"
      weight="mono_regular"
      style={[
        spacings.mrMi,
        style,
        shouldShowFullAddressOnWeb && {
          flex: 1,
          flexShrink: 1,
          minWidth: 0,
          // @ts-ignore web-only style for wrapping long hex addresses
          wordBreak: 'break-all',
          ...(isNarrowWebLayout && {
            // Custom fontSize clears Text's default lineHeight; without an explicit
            // value, wrapped mono hex addresses overlap on narrow layouts.
            lineHeight: Math.ceil(fontSize * 1.5)
          })
        }
      ]}
      numberOfLines={shouldShowFullAddressOnWeb ? undefined : 1}
      ellipsizeMode={isMobile || isNarrowWebLayout ? 'middle' : undefined}
    >
      {hideParentheses ? '' : '('}
      {searchHighlightSegments ? (
        <AddressSegments
          segments={searchHighlightSegments}
          fontSize={fontSize}
          highlightAppearance="primaryText"
        />
      ) : (
        shownAddress
      )}
      {hideParentheses ? '' : ')'}
    </Text>
  )
}

export default React.memo(PlainAddress)
