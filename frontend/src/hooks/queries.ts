import { useQuery } from '@tanstack/react-query'
import { getConnections, getIncomingRequests, getProfile } from '../api/endpoints'

/** Cached public profile, so author names are fetched once per user. */
export const useProfile = (id: number | null | undefined) =>
  useQuery({
    queryKey: ['profile', id],
    queryFn: () => getProfile(id as number),
    enabled: id != null,
    staleTime: Infinity,
  })

export const useConnections = (userId: number) =>
  useQuery({ queryKey: ['connections', userId], queryFn: () => getConnections(userId) })

export const useIncomingRequests = () =>
  useQuery({ queryKey: ['requests'], queryFn: getIncomingRequests, refetchInterval: 30_000 })
