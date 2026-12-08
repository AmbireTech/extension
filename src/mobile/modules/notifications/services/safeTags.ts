import { hexlify, randomBytes } from 'ethers'

import notificationsStorage from './notificationsStorage'

interface SafeTag {
  chainId: number
  address: string
  tag: string
}

const SAFE_TAGS_KEY = 'safeTags'

const readSafeTags = (): SafeTag[] => {
  const serialized = notificationsStorage.getString(SAFE_TAGS_KEY)
  if (!serialized) return []

  try {
    return JSON.parse(serialized) as SafeTag[]
  } catch (error) {
    console.error('Notifications: unreadable Safe tags, starting over', error)
    return []
  }
}

/**
 * Gives each Safe a random tag, kept on the phone, that the relayer puts in the Safe's push.
 * A tap then opens that Safe, while the push services that see the push never learn which
 * Safe it is. A Safe keeps its tag, and the tags of the Safes no longer passed are dropped.
 */
export const tagSafes = (safes: { chainId: number; address: string }[]): SafeTag[] => {
  const knownTags = readSafeTags()
  const taggedSafes = safes.map((safe) => ({
    ...safe,
    tag:
      knownTags.find(({ chainId, address }) => chainId === safe.chainId && address === safe.address)
        ?.tag ?? hexlify(randomBytes(16)).slice(2)
  }))
  if (JSON.stringify(taggedSafes) !== JSON.stringify(knownTags))
    notificationsStorage.set(SAFE_TAGS_KEY, JSON.stringify(taggedSafes))

  return taggedSafes
}

/** The address of the Safe a push's tag stands for. Null for a tag the phone doesn't know */
export const getSafeAddressByTag = (tag: string): string | null =>
  readSafeTags().find((safeTag) => safeTag.tag === tag)?.address ?? null
