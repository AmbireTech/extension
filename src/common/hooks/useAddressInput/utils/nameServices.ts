import { getNameService, NameServiceId } from '@ambire-common/services/nameResolvers'

/** Whether the value has a dot that is not its first or last character, so it may be a name */
export const getCanBeDomain = (trimmedValue: string) => {
  const dotIndex = trimmedValue.indexOf('.')

  return dotIndex !== -1 && dotIndex !== 0 && dotIndex !== trimmedValue.length - 1
}

/** The service of the entered name when the user turned it off. Null for any other value. */
export const getTurnedOffNameServiceId = (
  value: string,
  disabledNameServiceIds: NameServiceId[]
): NameServiceId | null => {
  const trimmedValue = value.trim()
  if (!getCanBeDomain(trimmedValue)) return null

  const nameServiceId = getNameService(trimmedValue)?.id
  if (!nameServiceId || !disabledNameServiceIds.includes(nameServiceId)) return null

  return nameServiceId
}
