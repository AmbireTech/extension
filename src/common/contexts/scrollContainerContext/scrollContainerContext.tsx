import React, { createContext } from 'react'
import { ScrollView } from 'react-native'

/** The scroll view that scrolls the current screen, so content inside it can scroll itself into view */
const ScrollContainerContext = createContext<React.RefObject<ScrollView | null>>({ current: null })

export { ScrollContainerContext }
