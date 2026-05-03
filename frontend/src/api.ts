import type { Issue, PaginatedIssues } from './types'

function apiOrigin(): string {
  const v = import.meta.env.VITE_API_BASE_URL
  if (typeof v === 'string' && v !== '') {
    return v.replace(/\/$/, '')
  }
  return window.location.origin
}

function url(path: string, query?: Record<string, string | undefined>) {
  const u = new URL(path, apiOrigin())
  if (query) {
    Object.entries(query).forEach(([k, v]) => {
      if (v != null && v !== '') u.searchParams.set(k, v)
    })
  }
  return u.toString()
}

export async function getIssues(
  query: { status?: string; category?: string; priority?: string; page?: string } = {}
): Promise<PaginatedIssues> {
  const res = await fetch(url('/api/issues', query))
  if (!res.ok) throw new Error(await readError(res))
  return res.json() as Promise<PaginatedIssues>
}

export async function createIssue(
  body: Pick<Issue, 'title' | 'description' | 'priority' | 'category' | 'status'>
): Promise<{ data: Issue }> {
  const res = await fetch(url('/api/issues'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(await readError(res))
  return res.json() as Promise<{ data: Issue }>
}

export async function updateIssue(
  id: number,
  body: Partial<Pick<Issue, 'title' | 'description' | 'priority' | 'category' | 'status'>>
): Promise<{ data: Issue }> {
  const res = await fetch(url(`/api/issues/${id}`), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(await readError(res))
  return res.json() as Promise<{ data: Issue }>
}

export async function deleteIssue(id: number): Promise<void> {
  const res = await fetch(url(`/api/issues/${id}`), {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(await readError(res))
}

async function readError(res: Response): Promise<string> {
  try {
    const j = (await res.json()) as { message?: string; errors?: Record<string, string[]> }
    if (j.errors) {
      return Object.entries(j.errors)
        .map(([k, v]) => `${k}: ${v.join(', ')}`)
        .join('; ')
    }
    return j.message ?? res.statusText
  } catch {
    return res.statusText
  }
}
