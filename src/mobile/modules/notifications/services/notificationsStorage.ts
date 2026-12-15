import { createMMKV } from 'react-native-mmkv'

/**
 * Kept apart from the controllers' storage, so a background task woken by a push can read
 * the settings without starting the controllers.
 */
const notificationsStorage = createMMKV({ id: 'notifications' })

export default notificationsStorage
