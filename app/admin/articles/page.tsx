/* eslint-disable */
'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import CategoryBadge from '@/components/CategoryBadge'
import Pagination from '@/components/Pagination'
import { formatDate } from '@/lib/utils'
import { Update } from '@/types'
import { AlertTriangle, Plus, Search } from 'lucide-react'
import { useToast } from '@/components/Toast'

type ArticleWithCounts = Update & { updated_at: string, word_count?: number }

export default function AdminArticles() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const { showToast } = useToast()

    const rawPage = parseInt(searchParams.get('page') || '1', 10)
    const initialPage = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1

    const [search, setSearch] = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const [categoryFilter, setCategoryFilter] = useState('All')
    const [statusFilter, setStatusFilter] = useState('All')
    const [currentPage, setCurrentPage] = useState(initialPage)

    const [articles, setArticles] = useState<ArticleWithCounts[]>([])
    const [totalCount, setTotalCount] = useState(0)
    const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({})
    const [loading, setLoading] = useState(true)

    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
    const [deleteConfirm, setDeleteConfirm] = useState<null | string | 'bulk'>(null)
    const [deleting, setDeleting] = useState(false)
    const [userRole, setUserRole] = useState<'admin' | 'editor'>('admin')

    useEffect(() => {
        fetch('/api/admin/session')
            .then(res => res.ok ? res.json() : null)
            .then(data => {
                if (data?.role) setUserRole(data.role)
            })
            .catch(() => {})
    }, [])

    const fetchArticles = useCallback(async () => {
        setLoading(true)
        const params = new URLSearchParams()
        if (debouncedSearch) params.set('search', debouncedSearch)
        if (categoryFilter !== 'All') params.set('category', categoryFilter)
        if (statusFilter !== 'All') params.set('status', statusFilter.toLowerCase())
        params.set('page', currentPage.toString())

        try {
            const res = await fetch(`/api/admin/articles?${params.toString()}`)
            if (res.ok) {
                const data = await res.json()
                setArticles(data.articles || [])
                setTotalCount(data.total || 0)
                setCategoryCounts(data.categoryCounts || {})
            } else {
                showToast('Could not load articles', 'error')
            }
        } catch (err) {
            console.error('Error fetching articles:', err)
            showToast('Could not load articles', 'error')
        } finally {
            setLoading(false)
        }
    }, [debouncedSearch, categoryFilter, statusFilter, currentPage, showToast])

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(search), 300)
        return () => clearTimeout(timer)
    }, [search])

    useEffect(() => {
        fetchArticles()
    }, [fetchArticles])

    useEffect(() => {
        const pageFromUrl = parseInt(searchParams.get('page') || '1', 10)
        if (pageFromUrl !== currentPage) {
            setCurrentPage(pageFromUrl)
        }
    }, [searchParams])

    const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearch(e.target.value)
        setCurrentPage(1)
        router.push('/admin/articles')
    }

    const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setCategoryFilter(e.target.value)
        setCurrentPage(1)
        router.push('/admin/articles')
    }

    const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setStatusFilter(e.target.value)
        setCurrentPage(1)
        router.push('/admin/articles')
    }

    const toggleSelection = (id: string) => {
        const newSet = new Set(selectedIds)
        if (newSet.has(id)) newSet.delete(id)
        else newSet.add(id)
        setSelectedIds(newSet)
    }

    const toggleAll = () => {
        if (selectedIds.size === articles.length && articles.length > 0) {
            setSelectedIds(new Set())
        } else {
            setSelectedIds(new Set(articles.map(a => a.id)))
        }
    }

    const updateFeatured = async (id: string, currentVal: boolean) => {
        if (!currentVal) {
            setArticles(prev => prev.map(a => a.id === id ? { ...a, is_featured: true } : a))
        } else {
            setArticles(prev => prev.map(a => a.id === id ? { ...a, is_featured: false } : a))
        }

        try {
            const res = await fetch(`/api/admin/articles/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_featured: !currentVal })
            })
            if (!res.ok) {
                showToast('Could not update featured flag', 'error')
            }
        } catch {
            showToast('Could not update featured flag', 'error')
        }
        fetchArticles()
    }

    const performDelete = async () => {
        if (!deleteConfirm) return

        setDeleting(true)
        try {
            if (deleteConfirm === 'bulk') {
                const results = await Promise.all(
                    Array.from(selectedIds).map(id =>
                        fetch(`/api/admin/articles/${id}`, { method: 'DELETE' }).then(r => r.ok)
                    )
                )
                if (results.some(ok => !ok)) {
                    showToast('Some articles could not be deleted', 'error')
                } else {
                    showToast(`${selectedIds.size} articles deleted`, 'success')
                }
                setSelectedIds(new Set())
            } else {
                const res = await fetch(`/api/admin/articles/${deleteConfirm}`, { method: 'DELETE' })
                if (!res.ok) {
                    showToast('Could not delete article', 'error')
                } else {
                    showToast('Article deleted', 'success')
                }
            }
            setDeleteConfirm(null)
            fetchArticles()
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('admin-badge-refresh'))
            }
        } catch (err) {
            console.error('Delete failed:', err)
            showToast('Delete failed', 'error')
        } finally {
            setDeleting(false)
        }
    }

    const performBulkAction = async (action: 'publish' | 'unpublish') => {
        setDeleting(true)
        try {
            const results = await Promise.all(
                Array.from(selectedIds).map(id =>
                    fetch(`/api/admin/articles/${id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ published_at: action === 'publish' ? new Date().toISOString() : null })
                    }).then(r => r.ok)
                )
            )
            if (results.some(ok => !ok)) {
                showToast(`Some articles could not be ${action}ed`, 'error')
            } else {
                showToast(`${selectedIds.size} articles ${action}ed`, 'success')
            }
            setSelectedIds(new Set())
            fetchArticles()
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('admin-badge-refresh'))
            }
        } catch (err) {
            console.error(`${action} failed:`, err)
            showToast(`${action} failed`, 'error')
        } finally {
            setDeleting(false)
        }
    }

    const totalPages = Math.ceil(totalCount / 20)

    // Construct base path preserving search state but updating page
    const currentPathParams = new URLSearchParams()
    if (debouncedSearch) currentPathParams.set('search', debouncedSearch)
    if (categoryFilter !== 'All') currentPathParams.set('category', categoryFilter)
    if (statusFilter !== 'All') currentPathParams.set('status', statusFilter.toLowerCase())
    const basePathParams = currentPathParams.toString()
    const paginationBasePath = `/admin/articles${basePathParams ? '?' + basePathParams : ''}`

    const listStatusMessage = loading
        ? 'Loading articles.'
        : `Showing ${articles.length} of ${totalCount} articles.`

    return (
        <div className="space-y-6 content-fade-in">
            <p className="sr-only" aria-live="polite" aria-atomic="true">
                {listStatusMessage}
            </p>
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                <h1 className="font-heading text-2xl font-bold text-slate-900">All articles</h1>
                <Link
                    href="/admin/articles/new"
                    className="inline-flex items-center justify-center gap-2 bg-gold text-slate-900 font-semibold px-4 py-2.5 rounded-lg hover:bg-amber-400 transition-colors duration-200 shadow-xs"
                >
                    <Plus className="w-4 h-4" aria-hidden />
                    New article
                </Link>
            </div>

            {/* FILTER BAR */}
            <div className="admin-card-glass p-4 md:p-5 rounded-xl shadow-card border border-white/60 flex flex-col md:flex-row gap-4 items-stretch md:items-center ring-1 ring-slate-900/2">
                <div className="flex-1 w-full relative">
                    <Search
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none"
                        aria-hidden
                    />
                    <input
                        type="search"
                        placeholder="Search titles…"
                        value={search}
                        onChange={handleSearchChange}
                        className="w-full pl-10 pr-4 py-2.5 border border-white/60 rounded-lg text-sm focus:ring-2 focus:ring-gold/45 focus:outline-hidden text-slate-900  bg-slate-50/50 backdrop-blur-xs transition-shadow"
                    />
                </div>

                <div className="flex gap-3 w-full md:w-auto">
                    <select
                        value={categoryFilter}
                        onChange={handleCategoryChange}
                        className="flex-1 md:w-48 appearance-none admin-card-glass text-slate-700  text-sm rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-gold/45 focus:outline-hidden transition-shadow"
                    >
                        <option value="All">All Categories</option>
                        {Object.entries(categoryCounts).map(([cat, count]) => (
                            <option key={cat} value={cat}>{cat} ({count})</option>
                        ))}
                        {/* Fallback categories if empty initially */}
                        {Object.keys(categoryCounts).length === 0 && ['MCA', 'SEBI', 'RBI', 'NCLT', 'IBC', 'FEMA', 'CCI', 'LABOUR', 'IFSCA', 'TAXATION'].map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                        ))}
                    </select>

                    <select
                        value={statusFilter}
                        onChange={handleStatusChange}
                        className="flex-1 md:w-40 appearance-none admin-card-glass text-slate-700  text-sm rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-gold/45 focus:outline-hidden transition-shadow"
                    >
                        <option value="All">All Status</option>
                        <option value="Published">Published</option>
                        <option value="Draft">Draft</option>
                    </select>
                </div>
            </div>
            
            <div className="text-sm text-slate-500  font-medium">
                Showing {totalCount} articles
            </div>

            {/* BULK ACTIONS BAR */}
            {selectedIds.size > 0 && (
                <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 rounded-xl p-4 flex items-center justify-between">
                    <div className="font-semibold text-amber-800 dark:text-amber-300">
                        {selectedIds.size} articles selected
                    </div>
                    <div className="space-x-3">
                        <button onClick={() => setSelectedIds(new Set())} className="text-sm font-medium text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-300 transition-colors">
                            Clear Selection
                        </button>
                        <button onClick={() => performBulkAction('publish')} disabled={deleting} className="bg-emerald-600 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50">
                            Publish
                        </button>
                        <button onClick={() => performBulkAction('unpublish')} disabled={deleting} className="bg-amber-600 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-amber-700 transition-colors disabled:opacity-50">
                            Unpublish
                        </button>
                        {userRole === 'admin' && (
                            <button onClick={() => setDeleteConfirm('bulk')} disabled={deleting} className="bg-red-600 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50">
                                Delete
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* ARTICLES TABLE */}
            <div className="admin-card-glass border border-white/60 overflow-hidden ring-1 ring-slate-900/2">
                {/* DESKTOP TABLE VIEW (md:block) */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="sticky top-0 z-10 bg-slate-50/95 text-slate-600 border-b border-slate-100 backdrop-blur-xs shadow-xs">
                            <tr>
                                <th className="px-6 py-4 w-12">
                                    <input 
                                        type="checkbox" 
                                        className="rounded-sm border-slate-300 text-slate-900 focus:ring-navy bg-slate-50/50 backdrop-blur-xs cursor-pointer" 
                                        checked={articles.length > 0 && selectedIds.size === articles.length}
                                        onChange={toggleAll}
                                    />
                                </th>
                                <th className="px-6 py-4 font-medium w-[30%]">Title</th>
                                <th className="px-6 py-4 font-medium">Category</th>
                                <th className="px-6 py-4 font-medium">Status</th>
                                <th className="px-6 py-4 font-medium">Words</th>
                                <th className="px-6 py-4 font-medium">Last Edited</th>
                                <th className="px-6 py-4 font-medium">Featured</th>
                                <th className="px-6 py-4 font-medium text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <>
                                    {Array.from({ length: 6 }).map((_, i) => (
                                        <tr key={i} className="animate-pulse">
                                            <td colSpan={8} className="px-6 py-4">
                                                <div className="h-4 bg-slate-100 rounded-sm w-2/3 max-w-md" />
                                            </td>
                                        </tr>
                                    ))}
                                </>
                            ) : articles.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="px-6 py-12 text-center">
                                        <p className="text-slate-500 mb-4">No articles found. Try adjusting your filters.</p>
                                        {totalCount === 0 && (
                                            <Link href="/admin/articles/new" className="text-amber-600 font-medium hover:underline">
                                                Write First Article
                                            </Link>
                                        )}
                                    </td>
                                </tr>
                            ) : (
                                articles.map(article => {
                                    const isPublished = !!article.published_at
                                    return (
                                        <tr key={article.id} className={`transition-colors duration-150 ${selectedIds.has(article.id) ? 'bg-amber-50/40' : 'hover:bg-slate-50/80'}`}>
                                            <td className="px-6 py-4">
                                                <input 
                                                    type="checkbox" 
                                                    className="rounded-sm border-slate-300 text-slate-900 focus:ring-navy bg-slate-50/50 backdrop-blur-xs cursor-pointer"
                                                    checked={selectedIds.has(article.id)}
                                                    onChange={() => toggleSelection(article.id)}
                                                />
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2 max-w-[340px]">
                                                    <Link href={`/admin/articles/${article.id}/edit`} className="font-semibold text-slate-900 hover:text-amber-600 transition-colors block max-w-[300px] truncate" title={article.title}>
                                                        {article.title}
                                                    </Link>
                                                    {article.is_sponsored && <span className="shrink-0 rounded-sm bg-violet-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-violet-800">Sponsored</span>}
                                                    {Array.isArray(article.tags) && article.tags.includes('Evergreen Guide') && (
                                                        <span className="shrink-0 rounded-sm bg-amber-100 border border-amber-300 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-900" title="Evergreen Guide">
                                                            📘 Guide
                                                        </span>
                                                    )}
                                                    {Array.isArray(article.tags) && article.tags.includes('Explained') && (
                                                        <span className="shrink-0 rounded-sm bg-sky-100 border border-sky-300 px-1.5 py-0.5 text-[9px] font-bold uppercase text-sky-900" title="Explained Piece">
                                                            🔍 Explained
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                {article.category ? <CategoryBadge category={article.category} className="text-xs!" /> : <span className="text-xs text-slate-500">Uncategorised</span>}
                                            </td>
                                            <td className="px-6 py-4">
                                                {isPublished ? (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                        Published
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                                                        Draft
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-slate-500">
                                                {article.word_count || 0}
                                            </td>
                                            <td className="px-6 py-4 text-slate-500 text-xs">
                                                {formatDate(article.updated_at || article.created_at || '')}
                                            </td>
                                            <td className="px-6 py-4">
                                                <input 
                                                    type="checkbox" 
                                                    className="rounded-sm border-slate-300 text-amber-500 focus:ring-amber-400 bg-slate-50/50 backdrop-blur-xs cursor-pointer"
                                                    checked={!!article.is_featured}
                                                    onChange={() => updateFeatured(article.id, !!article.is_featured)}
                                                />
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
                                                    <Link href={`/admin/articles/${article.id}/edit`} className="text-xs font-semibold text-slate-600 hover:text-amber-700 px-2 py-1 rounded-sm hover:bg-slate-100 transition-colors">
                                                        Edit
                                                    </Link>
                                                    {userRole === 'admin' && (
                                                        <button type="button" onClick={() => setDeleteConfirm(article.id)} className="text-xs font-semibold text-red-500 hover:text-red-700 px-2 py-1 rounded-sm hover:bg-red-50 transition-colors">
                                                            Delete
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* MOBILE CARD VIEW (md:hidden) — No horizontal overflow */}
                <div className="md:hidden divide-y divide-slate-100">
                    {loading ? (
                        <div className="p-6 text-center text-slate-400 animate-pulse text-sm">
                            Loading articles…
                        </div>
                    ) : articles.length === 0 ? (
                        <div className="p-6 text-center text-slate-500 text-sm">
                            No articles found. Try adjusting your search or filters.
                        </div>
                    ) : (
                        articles.map(article => {
                            const isPublished = !!article.published_at
                            return (
                                <div
                                    key={article.id}
                                    className={`p-4 space-y-2.5 transition-colors ${selectedIds.has(article.id) ? 'bg-amber-50/40' : 'hover:bg-slate-50/50'}`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <input 
                                                type="checkbox" 
                                                className="rounded-sm border-slate-300 text-slate-900 focus:ring-navy"
                                                checked={selectedIds.has(article.id)}
                                                onChange={() => toggleSelection(article.id)}
                                            />
                                            {article.category ? <CategoryBadge category={article.category} className="text-[11px]!" /> : <span className="text-[11px] text-slate-500">Uncategorised</span>}
                                        </div>
                                        {isPublished ? (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                Published
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                                                Draft
                                            </span>
                                        )}
                                    </div>

                                    <Link
                                        href={`/admin/articles/${article.id}/edit`}
                                        className="font-bold text-slate-900 text-sm line-clamp-2 block hover:text-amber-700"
                                    >
                                        {article.title}
                                    </Link>
                                    {article.is_sponsored && <span className="inline-flex rounded-sm bg-violet-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-violet-800">Sponsored</span>}

                                    <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
                                        <span>{formatDate(article.updated_at || article.created_at || '')}</span>
                                        <div className="flex items-center gap-3">
                                            <Link
                                                href={`/admin/articles/${article.id}/edit`}
                                                className="font-semibold text-amber-700 hover:underline text-xs"
                                            >
                                                Edit
                                            </Link>
                                            {userRole === 'admin' && (
                                                <button
                                                    type="button"
                                                    onClick={() => setDeleteConfirm(article.id)}
                                                    className="font-semibold text-red-500 hover:text-red-700 text-xs"
                                                >
                                                    Delete
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )
                        })
                    )}
                </div>
            </div>

            {/* PAGINATION */}
            {!loading && totalPages > 1 && (
                <Pagination currentPage={currentPage} totalPages={totalPages} basePath={paginationBasePath} />
            )}

            {/* DELETE MODAL */}
            {deleteConfirm && (
                <div
                    className="fixed inset-0 bg-slate-100/50 backdrop-blur-[2px] flex items-center justify-center p-4 z-50 content-fade-in"
                    role="presentation"
                    onClick={() => setDeleteConfirm(null)}
                >
                    <div
                        className="admin-card-glass shadow-2xl max-w-sm w-full p-6 text-center border border-white/60 ring-1 ring-slate-900/5"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delete-dialog-title"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/30 flex items-center justify-center mx-auto mb-4 text-red-600 dark:text-red-400">
                            <AlertTriangle className="w-6 h-6" aria-hidden />
                        </div>
                        <h3 id="delete-dialog-title" className="font-heading font-bold text-xl text-slate-900 mb-2">
                            Delete article{deleteConfirm === 'bulk' ? 's' : ''}?
                        </h3>
                        <p className="text-slate-500  mb-6 font-medium">
                            {deleteConfirm === 'bulk' 
                                ? `Are you sure you want to delete ${selectedIds.size} articles? This cannot be undone.`
                                : `Are you sure you want to delete this article? This cannot be undone.`
                            }
                        </p>
                        <div className="flex justify-center gap-3 pt-1">
                            <button
                                type="button"
                                onClick={() => setDeleteConfirm(null)}
                                disabled={deleting}
                                className="px-4 py-2.5 border border-white/60 rounded-lg text-slate-700  font-medium hover:bg-slate-50  transition-colors duration-200 disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={performDelete}
                                disabled={deleting}
                                className="px-4 py-2.5 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 transition-colors duration-200 shadow-xs disabled:opacity-50 disabled:pointer-events-none"
                            >
                                {deleting ? 'Deleting…' : 'Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
