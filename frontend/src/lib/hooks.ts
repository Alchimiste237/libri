import { useQuery } from '@tanstack/react-query'
import { api, queryString } from './api'
import type { Book, Category, Paginated, Plan, PlatformMeta } from './types'

export interface HomeData {
  featured: Book[]
  new_releases: Book[]
  popular: Book[]
  categories: Category[]
  plans: Plan[]
}

export function useMeta() {
  return useQuery({
    queryKey: ['meta'],
    queryFn: () => api<PlatformMeta>('/meta'),
    staleTime: 5 * 60 * 1000,
  })
}

export function useHome() {
  return useQuery({
    queryKey: ['home'],
    queryFn: () => api<HomeData>('/home'),
  })
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api<{ data: Category[] }>('/categories')).data,
    staleTime: 60 * 1000,
  })
}

export function usePlans() {
  return useQuery({
    queryKey: ['plans'],
    queryFn: async () => (await api<{ data: Plan[] }>('/plans')).data,
    staleTime: 60 * 1000,
  })
}

export type BookFilters = {
  q?: string
  category?: string
  language?: string
  sort?: string
  featured?: boolean
  author?: number
  page?: number
  per_page?: number
}

export function useBooks(filters: BookFilters) {
  return useQuery({
    queryKey: ['books', filters],
    queryFn: () => api<Paginated<Book>>(`/books${queryString({ ...filters })}`),
  })
}
