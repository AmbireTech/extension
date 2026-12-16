import React, { FC } from 'react'
import { View, ViewStyle } from 'react-native'

import ChevronLeftIcon from '@common/assets/svg/ChevronLeftIcon'
import ChevronRightIcon from '@common/assets/svg/ChevronRightIcon'
import IconButton from '@common/components/IconButton'
import { useTranslation } from '@common/config/localization'
import usePagination, { DOTS } from '@common/hooks/usePagination'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import PaginationItem from './PaginationItem'

export const SMALL_PAGE_STEP = 1
export const LARGE_PAGE_STEP = 10

// The ‹ of a 16 icon, as in the other small circle buttons
const ARROW_SIZE = { width: 6, height: 10 }

interface Props {
  page: number
  maxPages: number
  setPage: (page: number) => void
  isNextDisabled?: boolean
  isPrevDisabled?: boolean
  isDisabled?: boolean
  style?: ViewStyle
  hideLastPage?: boolean
}

const Pagination: FC<Props> = ({
  page,
  maxPages,
  setPage,
  isNextDisabled,
  isPrevDisabled,
  isDisabled,
  style,
  hideLastPage
}) => {
  const { theme } = useTheme()
  const { t } = useTranslation()
  const isPrevBlocked = page === 1 || !!isPrevDisabled || !!isDisabled
  const isNextBlocked = !!isNextDisabled || !!isDisabled
  const paginationRange = usePagination({
    currentPage: page,
    maxPages,
    siblingCount: 1,
    hideLastPage
  })

  const handleSmallPageStepDecrement = () => {
    setPage(page - SMALL_PAGE_STEP)
  }

  const handleSmallPageStepIncrement = () => {
    setPage(page + SMALL_PAGE_STEP)
  }

  const handleLargePageStepDecrement = () => {
    if (page <= LARGE_PAGE_STEP) {
      setPage(1)
    } else {
      setPage(page - LARGE_PAGE_STEP)
    }
  }

  const handleLargePageStepIncrement = () => {
    if (page + LARGE_PAGE_STEP >= maxPages) {
      setPage(maxPages)
      return
    }

    setPage(page + LARGE_PAGE_STEP)
  }

  return (
    <View style={[flexbox.directionRow, flexbox.justifyEnd, flexbox.alignCenter, style]}>
      <IconButton
        size="small"
        onPress={handleLargePageStepDecrement}
        disabled={isPrevBlocked}
        accessibilityLabel={t('Back {{count}} pages', { count: LARGE_PAGE_STEP })}
        style={spacings.mrMi}
        icon={
          <View style={flexbox.directionRow}>
            <ChevronLeftIcon {...ARROW_SIZE} color={theme.secondaryText} />
            <ChevronLeftIcon {...ARROW_SIZE} color={theme.secondaryText} />
          </View>
        }
      />
      <IconButton
        size="small"
        onPress={handleSmallPageStepDecrement}
        disabled={isPrevBlocked}
        accessibilityLabel={t('Previous page')}
        icon={<ChevronLeftIcon {...ARROW_SIZE} color={theme.secondaryText} />}
      />
      <View style={[flexbox.directionRow, spacings.phTy]}>
        {paginationRange.map((pageNumber) => {
          if (typeof pageNumber !== 'number' || String(pageNumber).includes(DOTS)) {
            return <PaginationItem key={pageNumber} />
          }

          return (
            <PaginationItem
              key={pageNumber}
              number={pageNumber}
              setPage={setPage}
              isActive={pageNumber === page}
              isDisabled={isDisabled}
            />
          )
        })}
      </View>
      <IconButton
        size="small"
        onPress={handleSmallPageStepIncrement}
        disabled={isNextBlocked}
        accessibilityLabel={t('Next page')}
        style={spacings.mrMi}
        icon={<ChevronRightIcon {...ARROW_SIZE} color={theme.secondaryText} />}
      />
      <IconButton
        size="small"
        onPress={handleLargePageStepIncrement}
        disabled={isNextBlocked}
        accessibilityLabel={t('Forward {{count}} pages', { count: LARGE_PAGE_STEP })}
        icon={
          <View style={flexbox.directionRow}>
            <ChevronRightIcon {...ARROW_SIZE} color={theme.secondaryText} />
            <ChevronRightIcon {...ARROW_SIZE} color={theme.secondaryText} />
          </View>
        }
      />
    </View>
  )
}

export default Pagination
