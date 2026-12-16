import { useCallback, useEffect, useRef } from 'react'

import { ResolveDomainErrorId } from '@ambire-common/interfaces/domains'
import { NameServiceId } from '@ambire-common/services/nameResolvers'
import useController from '@common/hooks/useController'

interface Props {
  domain: string
}

// Define the type for our pending promises tracker
type Resolver = {
  resolve: (result: { address: string | undefined; type: NameServiceId } | undefined) => void
  reject: (reason?: any) => void
}

/** Why a name did not resolve. The id is set only for a failure the user can fix from the field. */
export class ResolveDomainError extends Error {
  id?: ResolveDomainErrorId

  constructor(message: string, id?: ResolveDomainErrorId) {
    super(message)
    this.name = 'ResolveDomainError'
    this.id = id
  }
}

const useResolveDomain = () => {
  const {
    state: { domainToAddresses, resolveDomainsErrors, resolveDomainsStatus },
    dispatch
  } = useController('DomainsController')

  const requests = useRef<Record<string, Resolver>>({})
  // Read through a ref to keep `resolveDomain` stable. Otherwise, each status change would make the
  // address fields on the screen resolve their names again
  const resolveDomainsStatusRef = useRef(resolveDomainsStatus)

  useEffect(() => {
    resolveDomainsStatusRef.current = resolveDomainsStatus

    Object.keys(requests.current).forEach((domain) => {
      const status = resolveDomainsStatus[domain]
      const resolver = requests.current[domain]

      if (!resolver) return

      if (status === 'RESOLVED') {
        resolver.resolve(domainToAddresses[domain])
        delete requests.current[domain]
      } else if (status === 'FAILED') {
        resolver.reject(
          new ResolveDomainError(
            resolveDomainsErrors[domain]?.message || `Failed to resolve domain: ${domain}`,
            resolveDomainsErrors[domain]?.id
          )
        )
        delete requests.current[domain]
      }
    })
  }, [domainToAddresses, resolveDomainsErrors, resolveDomainsStatus])

  const handleResolveDomain = useCallback(
    ({
      domain
    }: Props): Promise<{ address: string | undefined; type: NameServiceId } | undefined> => {
      const promise = new Promise<{ address: string | undefined; type: NameServiceId } | undefined>(
        (resolve, reject) => {
          requests.current[domain] = { resolve, reject }
        }
      )

      // Another field may be resolving the same name, and its result settles this request too. A
      // finished status is not reused, as it stays in the state long after the result is outdated
      if (resolveDomainsStatusRef.current[domain] !== 'LOADING')
        dispatch({
          type: 'method',
          params: { method: 'resolveDomain', args: [{ domain }] }
        })

      return promise
    },
    [dispatch]
  )

  return {
    resolveDomain: handleResolveDomain
  }
}

export default useResolveDomain
