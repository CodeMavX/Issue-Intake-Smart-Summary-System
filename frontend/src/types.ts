export type Issue = {
  id: number
  title: string
  description: string
  priority: string
  category: string
  status: string
  summary: string | null
  next_action: string | null
  is_escalated: boolean
  created_at: string | null
  updated_at: string | null
}

export type PaginatedIssues = {
  data: Issue[]
  links: {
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
    from: number | null
    to: number | null
  }
}

export const PRIORITIES = ['low', 'normal', 'high', 'critical'] as const
export const CATEGORIES = ['bug', 'feature', 'infrastructure', 'other'] as const
export const STATUSES = ['open', 'in_progress', 'resolved', 'closed'] as const
