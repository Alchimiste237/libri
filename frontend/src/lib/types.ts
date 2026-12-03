export type Role = 'reader' | 'author' | 'admin'
export type Currency = 'XAF' | 'USD' | 'EUR'

export interface AuthorProfile {
  pen_name?: string | null
  bio?: string | null
  payout_method?: 'mobile_money' | 'bank' | null
  payout_provider?: string | null
  payout_account_name?: string | null
  payout_account_number?: string | null
  payout_currency?: string | null
}

export interface Subscription {
  id: number
  status: 'pending' | 'active' | 'cancelled' | 'expired' | 'past_due'
  is_active: boolean
  amount: number
  currency: Currency
  auto_renew: boolean
  started_at: string | null
  current_period_start: string | null
  current_period_end: string | null
  cancelled_at: string | null
  plan_id: number
  plan?: Plan
  user?: { id: number; name: string; email: string }
}

export interface User {
  id: number
  name: string
  email: string
  role: Role
  locale: string
  status: string
  created_at?: string | null
  author_profile?: AuthorProfile | null
  has_active_subscription?: boolean | null
  active_subscription?: Subscription | null
  books_count?: number
}

export interface Category {
  id: number
  slug: string
  name: string
  name_en: string
  name_fr: string
  books_count?: number
}

export interface Plan {
  id: number
  code: string
  name: string
  name_en: string
  name_fr: string
  interval: 'month' | 'year'
  interval_days: number
  prices: Record<Currency, number>
  is_active: boolean
}

export interface ChapterToc {
  id: number
  position: number
  title: string
  word_count: number
  is_preview: boolean
}

export interface Chapter extends ChapterToc {
  content: string
}

export interface Book {
  id: number
  slug: string
  title: string
  description: string
  language: 'en' | 'fr'
  cover_url: string | null
  file_format: string | null
  isbn: string | null
  published_on: string | null
  status: 'draft' | 'pending' | 'published' | 'rejected'
  is_featured: boolean
  preview_chapters: number
  page_count: number
  word_count: number
  view_count: number
  rating_avg: number | null
  reviews_count?: number
  chapters_count?: number
  published_at: string | null
  submitted_at?: string | null
  rejection_reason?: string | null
  copyright_declared?: boolean
  author?: { id: number; name: string; bio?: string | null }
  category?: { id: number; slug: string; name: string } | null
  is_owned: boolean
  can_read_full?: boolean
  chapters?: ChapterToc[]
  related?: Book[]
  saved_in_library?: boolean
  reading_progress?: { chapter_id: number | null; percent: number; last_read_at: string | null } | null
}

export interface Review {
  id: number
  rating: number
  comment: string | null
  is_hidden: boolean
  user?: { id: number; name: string }
  book?: { id: number; slug: string; title: string }
  created_at: string
}

export interface Payment {
  id: number
  reference: string
  amount: number
  currency: Currency
  status: 'pending' | 'processing' | 'succeeded' | 'failed' | 'refunded'
  method: 'mobile_money' | 'card'
  provider: string
  phone: string | null
  paid_at: string | null
  created_at: string
  plan?: { id: number; name: string } | null
  user?: { id: number; name: string; email: string }
}

export interface CheckoutResult {
  payment: Payment
  subscription: Subscription
  checkout: {
    mode: string
    message: string
    confirm_endpoint: string
  }
}

export interface ReadingContent {
  book: {
    id: number
    slug: string
    title: string
    author: string
    language: string
    cover_url: string | null
    preview_chapters: number
  }
  chapters: Chapter[]
  progress: { chapter_id: number | null; percent: number } | null
  bookmarks: Array<{ id: number; chapter_id: number | null; label: string | null; percent: number }>
  watermark: string
  heartbeat_interval: number
}

export interface Bookmark {
  id: number
  chapter_id: number | null
  label: string | null
  percent: number
  created_at?: string
}

export interface AuthorEarning {
  id: number
  period: string
  qualified_seconds: number
  share_percent: number
  pool_amount_xaf: number
  amount_xaf: number
  status: 'accrued' | 'paid'
  payout_id: number | null
  author?: { id: number; name: string; email: string }
}

export interface Payout {
  id: number
  reference: string
  period: string
  amount_xaf: number
  currency: string
  status: 'pending' | 'processing' | 'paid' | 'failed'
  method: string | null
  provider: string | null
  destination: string | null
  notes: string | null
  paid_at: string | null
  created_at: string
  author?: { id: number; name: string; email: string }
}

export interface RevenuePool {
  id: number
  period: string
  gross_amount_xaf: string | number
  fees_amount_xaf: string | number
  eligible_amount_xaf: string | number
  author_pool_xaf: string | number
  qualified_seconds: number
  status: string
  calculated_at: string | null
}

export interface Paginated<T> {
  data: T[]
  links?: {
    first: string | null
    last: string | null
    prev: string | null
    next: string | null
  }
  meta: {
    current_page: number
    last_page: number
    per_page: number
    total: number
  }
}

export interface PlatformMeta {
  platform_name: string
  support_email: string
  copyright_policy: string
  locales: string[]
  currencies: Currency[]
  author_pool_share: number
  min_payout_xaf: number
  preview_chapters: number
}
