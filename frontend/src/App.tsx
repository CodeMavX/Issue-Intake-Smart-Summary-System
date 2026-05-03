import { useCallback, useEffect, useState } from 'react'
import * as api from './api'
import type { Issue, PaginatedIssues } from './types'
import { CATEGORIES, PRIORITIES, STATUSES } from './types'

type Filters = { status: string; category: string; priority: string }

type ModalMode = null | 'create' | 'view' | 'edit'

const emptyForm = {
  title: '',
  description: '',
  priority: 'normal' as Issue['priority'],
  category: 'bug' as Issue['category'],
  status: 'open' as Issue['status'],
}

function titleCaseStatus(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

function formatWhen(iso: string | null): string {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  } catch {
    return iso
  }
}

function badgeStatus(status: string): string {
  const map: Record<string, string> = {
    open: 'badge badge--status-open',
    in_progress: 'badge badge--status-in_progress',
    resolved: 'badge badge--status-resolved',
    closed: 'badge badge--status-closed',
  }
  return map[status] ?? 'badge badge--status-closed'
}

function badgeCategory(cat: string): string {
  const map: Record<string, string> = {
    bug: 'badge badge--cat-bug',
    feature: 'badge badge--cat-feature',
    infrastructure: 'badge badge--cat-infrastructure',
    other: 'badge badge--cat-other',
  }
  return map[cat] ?? 'badge badge--cat-other'
}

function badgePriority(pri: string): string {
  const map: Record<string, string> = {
    low: 'badge badge--pri-low',
    normal: 'badge badge--pri-normal',
    high: 'badge badge--pri-high',
    critical: 'badge badge--pri-critical',
  }
  return map[pri] ?? 'badge badge--pri-normal'
}

function ListSkeleton() {
  return (
    <div className="skeleton-stack" aria-hidden>
      <div className="skeleton-card" />
      <div className="skeleton-card" />
      <div className="skeleton-card" />
    </div>
  )
}

type FormState = typeof emptyForm

function IssueFormFields({
  form,
  setForm,
}: {
  form: FormState
  setForm: React.Dispatch<React.SetStateAction<FormState>>
}) {
  return (
    <div className="form-stack">
      <label className="label">
        Title <span className="req">*</span>
        <input
          required
          value={form.title}
          onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          placeholder="Short summary for the queue"
        />
      </label>
      <label className="label">
        Description <span className="req">*</span>
        <textarea
          required
          className="field-description"
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          placeholder="Steps to reproduce, impact, environment, links…"
        />
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.85rem' }}>
        <label className="label">
          Priority
          <select
            value={form.priority}
            onChange={(e) =>
              setForm((f) => ({ ...f, priority: e.target.value as Issue['priority'] }))
            }
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {titleCaseStatus(p)}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          Category
          <select
            value={form.category}
            onChange={(e) =>
              setForm((f) => ({ ...f, category: e.target.value as Issue['category'] }))
            }
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {titleCaseStatus(c)}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          Status
          <select
            value={form.status}
            onChange={(e) =>
              setForm((f) => ({ ...f, status: e.target.value as Issue['status'] }))
            }
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {titleCaseStatus(s)}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  )
}

function IssueDetailContent({ issue, inDrawer }: { issue: Issue; inDrawer?: boolean }) {
  const descriptionBlock = (
    <div className={`detail-block${inDrawer ? ' detail-block--scroll-host' : ''}`}>
      <span className="callout-label">Description</span>
      <div
        className={`description-scroll${inDrawer ? ' description-scroll--drawer' : ''}`}
        tabIndex={0}
      >
        <p className="body">{issue.description}</p>
      </div>
    </div>
  )

  const inner = (
    <>
      <div className="detail-block">
        <span className="callout-label">Title</span>
        <p className="body issue-detail-title">{issue.title}</p>
      </div>

      <div className="badge-row detail-badges">
        <span className={badgeStatus(issue.status)}>{titleCaseStatus(issue.status)}</span>
        <span className={badgeCategory(issue.category)}>{issue.category}</span>
        <span className={badgePriority(issue.priority)}>{issue.priority}</span>
        {issue.is_escalated && <span className="badge badge--escalation">Escalation</span>}
      </div>

      {descriptionBlock}

      <div className="callout callout--summary">
        <span className="callout-label">Summary</span>
        <p>{issue.summary ?? '—'}</p>
      </div>

      <div className="callout callout--action">
        <span className="callout-label">Suggested next action</span>
        <p>{issue.next_action ?? '—'}</p>
      </div>

      <div className="detail-foot">
        Created {formatWhen(issue.created_at)} · Updated {formatWhen(issue.updated_at)}
      </div>
    </>
  )

  if (inDrawer) {
    return <div className="issue-detail-drawer-inner">{inner}</div>
  }
  return inner
}

export default function App() {
  const [items, setItems] = useState<Issue[]>([])
  const [meta, setMeta] = useState<PaginatedIssues['meta'] | null>(null)
  const [page, setPage] = useState(1)
  const [listVersion, setListVersion] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filters, setFilters] = useState<Filters>({ status: '', category: '', priority: '' })
  const [selected, setSelected] = useState<Issue | null>(null)
  const [modal, setModal] = useState<ModalMode>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)

  const closeModal = useCallback(() => {
    setModal(null)
    setDeleteConfirmOpen(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await api.getIssues({
          status: filters.status || undefined,
          category: filters.category || undefined,
          priority: filters.priority || undefined,
          page: String(page),
        })
        if (cancelled) return
        setItems(res.data)
        setMeta(res.meta)
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Failed to load')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [filters.status, filters.category, filters.priority, page, listVersion])

  useEffect(() => {
    if (loading || !meta) return
    if (meta.last_page < 1) return
    if (page > meta.last_page) {
      setPage(meta.last_page)
    }
  }, [loading, meta, page])

  useEffect(() => {
    if (!modal && !deleteConfirmOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (deleteConfirmOpen) {
        setDeleteConfirmOpen(false)
        return
      }
      closeModal()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal, deleteConfirmOpen, closeModal])

  useEffect(() => {
    if (!selected) return
    const still = items.find((i) => i.id === selected.id)
    if (still && still !== selected) {
      setSelected(still)
    } else if (!still) {
      setSelected(null)
      setModal(null)
      setDeleteConfirmOpen(false)
    }
  }, [items, selected])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const { data } = await api.createIssue(form)
      setForm(emptyForm)
      setSelected(data)
      setModal(null)
      setPage(1)
      setListVersion((v) => v + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault()
    if (!selected) return
    setSaving(true)
    setError(null)
    try {
      const { data } = await api.updateIssue(selected.id, form)
      setSelected(data)
      setModal(null)
      setListVersion((v) => v + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  function startEdit(issue: Issue) {
    setDeleteConfirmOpen(false)
    setSelected(issue)
    setModal('edit')
    setForm({
      title: issue.title,
      description: issue.description,
      priority: issue.priority,
      category: issue.category,
      status: issue.status,
    })
  }

  function openDeleteConfirm() {
    if (!selected) return
    setDeleteConfirmOpen(true)
  }

  async function confirmDeleteIssue() {
    if (!selected) return
    setDeleteConfirmOpen(false)
    setSaving(true)
    setError(null)
    try {
      await api.deleteIssue(selected.id)
      setModal(null)
      setSelected(null)
      setListVersion((v) => v + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed')
    } finally {
      setSaving(false)
    }
  }

  const activeFilters =
    (filters.status ? 1 : 0) + (filters.category ? 1 : 0) + (filters.priority ? 1 : 0)

  function toggleIssueSelection(issue: Issue) {
    setModal(null)
    setDeleteConfirmOpen(false)
    setSelected((cur) => (cur?.id === issue.id ? null : issue))
  }

  return (
    <div className="app-layout">
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-row">
            <div className="brand-mark" aria-hidden>
              II
            </div>
            <div className="brand-text">
              <h1>Issue Intake &amp; Summary</h1>
              <p>Operations queue with triage metadata, smart summaries, and escalation signals.</p>
            </div>
          </div>
        </div>
      </header>

      <main className="main">
        {error && (
          <div className="flash" role="alert">
            {error}
          </div>
        )}

        <section className="filters-card" aria-label="Filters">
          <div className="filters-head">
            <span className="filters-title">Filters</span>
            {activeFilters > 0 && (
              <span className="count-pill">
                {activeFilters} active
              </span>
            )}
          </div>
          <div className="filters-row">
            <div className="filter-field">
              <span>Status</span>
              <select
                value={filters.status}
                onChange={(e) => {
                  setPage(1)
                  setFilters((f) => ({ ...f, status: e.target.value }))
                }}
              >
                <option value="">All statuses</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {titleCaseStatus(s)}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-field">
              <span>Category</span>
              <select
                value={filters.category}
                onChange={(e) => {
                  setPage(1)
                  setFilters((f) => ({ ...f, category: e.target.value }))
                }}
              >
                <option value="">All categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {titleCaseStatus(c)}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-field">
              <span>Priority</span>
              <select
                value={filters.priority}
                onChange={(e) => {
                  setPage(1)
                  setFilters((f) => ({ ...f, priority: e.target.value }))
                }}
              >
                <option value="">All priorities</option>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {titleCaseStatus(p)}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setPage(1)
                  setFilters({ status: '', category: '', priority: '' })
                }}
              >
                Reset filters
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setForm(emptyForm)
                  setSelected(null)
                  setModal('create')
                }}
              >
                New issue
              </button>
            </div>
          </div>
        </section>

        <div className={`split${selected ? ' split--panel' : ''}`}>
          <section className="queue queue-col" aria-label="Issue queue">
            <div className="section-head">
              <h2>Queue</h2>
              {!loading && meta != null && (
                <span className="count-pill">
                  {meta.total} {meta.total === 1 ? 'issue' : 'issues'}
                  {meta.last_page > 1 ? ` · page ${meta.current_page} of ${meta.last_page}` : ''}
                </span>
              )}
            </div>

            <div className="queue-scroll">
              {loading && <ListSkeleton />}

              {!loading && items.length === 0 && (
                <div className="muted-block">No issues match the current filters.</div>
              )}

              {!loading && items.length > 0 && (
                <div className="issue-list">
                  {items.map((issue) => (
                    <button
                      key={issue.id}
                      type="button"
                      className={`issue-row${selected?.id === issue.id ? ' is-active' : ''}`}
                      aria-pressed={selected?.id === issue.id}
                      onClick={() => toggleIssueSelection(issue)}
                    >
                      <div className="issue-row-top">
                        <h3 className="issue-title">{issue.title}</h3>
                        <span className="issue-id">#{issue.id}</span>
                      </div>
                      <div className="badge-row">
                        <span className={badgeStatus(issue.status)}>{titleCaseStatus(issue.status)}</span>
                        <span className={badgeCategory(issue.category)}>{issue.category}</span>
                        <span className={badgePriority(issue.priority)}>{issue.priority}</span>
                        {issue.is_escalated && (
                          <span className="badge badge--escalation">Escalation</span>
                        )}
                      </div>
                      {issue.summary && <p className="issue-preview">{issue.summary}</p>}
                      <div className="issue-meta-line">Updated {formatWhen(issue.updated_at)}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {!loading && meta != null && meta.total > 0 && (
              <nav className="pagination" aria-label="Pagination">
                <div className="pagination-meta">
                  {meta.from != null && meta.to != null ? (
                    <>
                      Showing <strong>{meta.from}</strong>–<strong>{meta.to}</strong> of{' '}
                      <strong>{meta.total}</strong>
                    </>
                  ) : (
                    <>
                      <strong>{items.length}</strong> on this page · <strong>{meta.total}</strong> total
                    </>
                  )}
                </div>
                {meta.last_page > 1 && (
                  <div className="pagination-nav">
                    <button
                      type="button"
                      className="btn"
                      disabled={meta.current_page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </button>
                    <span className="pagination-page">
                      Page {meta.current_page} of {meta.last_page}
                    </span>
                    <button
                      type="button"
                      className="btn"
                      disabled={meta.current_page >= meta.last_page}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </button>
                  </div>
                )}
              </nav>
            )}
          </section>

          {selected && (
            <aside className="drawer" aria-label="Selected issue">
              <div className="drawer-head">
                <h2>Issue #{selected.id}</h2>
              </div>
              <div className="drawer-scroll drawer-scroll--fill">
                <div className="drawer-toolbar">
                  <button type="button" className="btn btn-primary" onClick={() => setModal('view')}>
                    Detail
                  </button>
                  <button type="button" className="btn" onClick={() => startEdit(selected)}>
                    Edit
                  </button>
                  <button type="button" className="btn btn-danger" onClick={openDeleteConfirm} disabled={saving}>
                    Delete
                  </button>
                </div>
                <IssueDetailContent issue={selected} inDrawer />
              </div>
            </aside>
          )}
        </div>
      </main>
    </div>

    {modal != null && (
      <div
        className="modal-backdrop"
        role="presentation"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) closeModal()
        }}
      >
        <div
          className="modal-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="issue-modal-title"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <header className="modal-header">
            <h2 id="issue-modal-title">
              {modal === 'create' && 'New issue'}
              {modal === 'edit' && selected && `Edit issue #${selected.id}`}
              {modal === 'view' && selected && `Issue #${selected.id}`}
            </h2>
            <button type="button" className="modal-close" aria-label="Close" onClick={closeModal}>
              ×
            </button>
          </header>

          <div className="modal-body">
            {modal === 'create' && (
              <form onSubmit={handleCreate}>
                <IssueFormFields form={form} setForm={setForm} />
                <div className="form-actions">
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Creating…' : 'Create issue'}
                  </button>
                  <button type="button" className="btn" onClick={closeModal} disabled={saving}>
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {modal === 'edit' && selected && (
              <form onSubmit={handleUpdate}>
                <IssueFormFields form={form} setForm={setForm} />
                <div className="form-actions">
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Saving…' : 'Save changes'}
                  </button>
                  <button type="button" className="btn" onClick={closeModal} disabled={saving}>
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {modal === 'view' && selected && (
              <div>
                <div className="modal-toolbar">
                  <button type="button" className="btn btn-primary" onClick={() => startEdit(selected)}>
                    Edit
                  </button>
                  <button type="button" className="btn btn-danger" onClick={openDeleteConfirm} disabled={saving}>
                    Delete
                  </button>
                </div>
                <IssueDetailContent issue={selected} />
              </div>
            )}
          </div>
        </div>
      </div>
    )}

    {deleteConfirmOpen && selected && (
      <div
        className="confirm-backdrop"
        role="presentation"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) setDeleteConfirmOpen(false)
        }}
      >
        <div
          className="confirm-dialog"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          aria-describedby="delete-confirm-desc"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <h3 id="delete-confirm-title" className="confirm-title">
            Delete this issue?
          </h3>
          <p id="delete-confirm-desc" className="confirm-desc">
            This permanently removes issue <strong>#{selected.id}</strong> from the queue. Summaries and history cannot
            be recovered.
          </p>
          <p className="confirm-issue-ref">{selected.title}</p>
          <div className="confirm-actions">
            <button type="button" className="btn" onClick={() => setDeleteConfirmOpen(false)} disabled={saving}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger" onClick={confirmDeleteIssue} disabled={saving}>
              {saving ? 'Deleting…' : 'Delete permanently'}
            </button>
          </div>
        </div>
      </div>
    )}
    </div>
  )
}
