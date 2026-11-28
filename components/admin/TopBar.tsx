'use client'

import { usePathname } from 'next/navigation'
import { ChevronRight, Download, ExternalLink, Home, PenSquare, Radio, TrendingUp, Users, BookOpen, Plus } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import AdminGlobalSearch from './AdminGlobalSearch'

interface BreadcrumbSegment {
    label: string
    href?: string
}

function segmentsForPath(pathname: string): BreadcrumbSegment[] {
    const base: BreadcrumbSegment = { label: 'Admin', href: '/admin/dashboard' }

    if (pathname === '/admin/dashboard') return [base, { label: 'Dashboard' }]
    if (pathname === '/admin/radar') return [base, { label: 'Regulator Radar' }]
    if (pathname === '/admin/articles/new') return [base, { label: 'Articles', href: '/admin/articles' }, { label: 'New Article' }]
    if (pathname === '/admin/articles') return [base, { label: 'Articles' }]
    if (pathname.startsWith('/admin/articles/') && pathname.endsWith('/edit')) return [base, { label: 'Articles', href: '/admin/articles' }, { label: 'Edit Article' }]
    if (pathname === '/admin/subscribers') return [base, { label: 'Subscribers' }]
    if (pathname === '/admin/newsletter') return [base, { label: 'Newsletter' }]
    if (pathname === '/admin/newsletter/history') return [base, { label: 'Newsletter', href: '/admin/newsletter' }, { label: 'Email History' }]
    if (pathname.startsWith('/admin/newsletter/history/')) return [base, { label: 'Newsletter', href: '/admin/newsletter' }, { label: 'History', href: '/admin/newsletter/history' }, { label: 'Campaign' }]
    if (pathname === '/admin/newsletter-pdfs') return [base, { label: 'Newsletter', href: '/admin/newsletter' }, { label: 'Newsletter PDFs' }]
    if (pathname === '/admin/analytics') return [base, { label: 'Analytics' }]
    if (pathname === '/admin/analytics/articles') return [base, { label: 'Analytics', href: '/admin/analytics' }, { label: 'Article Stats' }]
    if (pathname === '/admin/analytics/tools') return [base, { label: 'Analytics', href: '/admin/analytics' }, { label: 'Tool Usage' }]
    if (pathname === '/admin/glossary') return [base, { label: 'Glossary' }]
    if (pathname === '/admin/glossary/new') return [base, { label: 'Glossary', href: '/admin/glossary' }, { label: 'New Term' }]
    if (pathname.startsWith('/admin/glossary/') && pathname.endsWith('/edit')) return [base, { label: 'Glossary', href: '/admin/glossary' }, { label: 'Edit Term' }]
    if (pathname === '/admin/documents') return [base, { label: 'Documents' }]
    if (pathname === '/admin/documents/analytics') return [base, { label: 'Documents', href: '/admin/documents' }, { label: 'AI Analytics' }]
    if (pathname === '/admin/repo-rate') return [base, { label: 'Repo Rate' }]
    if (pathname === '/admin/rates') return [base, { label: 'Tool Rates' }]
    if (pathname === '/admin/rule-engine') return [base, { label: 'Rule Engine' }]
    if (pathname === '/admin/rule-learning') return [base, { label: 'Rule Learning' }]
    if (pathname === '/admin/roc') return [base, { label: 'ROC Forms' }]
    if (pathname === '/admin/calendar') return [base, { label: 'Calendar' }]
    if (pathname === '/admin/compliance') return [base, { label: 'Compliance' }]
    if (pathname === '/admin/compliance/suggestions') return [base, { label: 'Compliance', href: '/admin/compliance' }, { label: 'Suggestions' }]
    if (pathname === '/admin/notifications') return [base, { label: 'Push Broadcast' }]
    if (pathname === '/admin/feedback') return [base, { label: 'Reader Feedback' }]
    if (pathname === '/admin/company-data') return [base, { label: 'Company Data' }]
    if (pathname.startsWith('/admin/company-data/')) return [base, { label: 'Company Data', href: '/admin/company-data' }, { label: 'Record Details' }]
    if (pathname === '/admin/partner-interests') return [base, { label: 'Partner Interests' }]
    if (pathname === '/admin/settings') return [base, { label: 'Settings' }]
    if (pathname === '/admin/settings/api-keys') return [base, { label: 'Settings', href: '/admin/settings' }, { label: 'API Keys' }]
    if (pathname === '/admin/audit-log') return [base, { label: 'Audit Log' }]
    return [base]
}

function titleForPath(pathname: string): string {
    const segs = segmentsForPath(pathname)
    return segs[segs.length - 1]?.label ?? 'Admin'
}

function getGreeting(): string {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
}

// Contextual action per page
interface CtxAction {
    label: string
    href: string
    icon: React.ElementType
    colorClass: string
}

function getContextualAction(pathname: string): CtxAction | null {
    if (pathname === '/admin/articles' || (pathname.startsWith('/admin/articles/') && !pathname.endsWith('/new') && !pathname.endsWith('/edit'))) {
        return { label: 'New Article', href: '/admin/articles/new', icon: PenSquare, colorClass: 'text-white btn-vibrant-amber' }
    }
    if (pathname === '/admin/glossary') {
        return { label: 'New Term', href: '/admin/glossary/new', icon: Plus, colorClass: 'text-white btn-vibrant-amber' }
    }
    if (pathname === '/admin/glossary/new' || (pathname.startsWith('/admin/glossary/') && pathname.endsWith('/edit'))) {
        return { label: 'All Terms', href: '/admin/glossary', icon: BookOpen, colorClass: 'text-white btn-vibrant-amber' }
    }
    if (pathname === '/admin/subscribers') {
        return { label: 'Export CSV', href: '/api/admin/subscribers?export=csv', icon: Download, colorClass: 'text-white btn-vibrant-amber' }
    }
    if (pathname === '/admin/analytics' || pathname.startsWith('/admin/analytics/')) {
        return { label: 'Article Stats', href: '/admin/analytics/articles', icon: TrendingUp, colorClass: 'text-white btn-vibrant-amber' }
    }
    if (pathname === '/admin/newsletter') {
        return { label: 'View Subscribers', href: '/admin/subscribers', icon: Users, colorClass: 'text-white btn-vibrant-amber' }
    }
    return null
}

export default function TopBar() {
    const pathname = usePathname()
    const title = titleForPath(pathname)
    const segments = segmentsForPath(pathname)
    const greeting = getGreeting()
    const ctxAction = getContextualAction(pathname)
    const isRadarActive = pathname === '/admin/radar'
    const [time, setTime] = useState('')
    const [dateLabel, setDateLabel] = useState('')
    const [scrolled, setScrolled] = useState(false)

    // Live clock
    useEffect(() => {
        function tick() {
            const now = new Date()
            setTime(now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }))
            setDateLabel(now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }))
        }
        tick()
        const id = setInterval(tick, 1000)
        return () => clearInterval(id)
    }, [])

    // Scroll shadow on parent scrollable
    useEffect(() => {
        const main = document.getElementById('main-content') || document.getElementById('admin-main-scroll')
        if (!main) return
        const onScroll = () => setScrolled(main.scrollTop > 4)
        main.addEventListener('scroll', onScroll, { passive: true })
        return () => main.removeEventListener('scroll', onScroll)
    }, [])

    return (
        <header className={`admin-topbar-sticky admin-topbar min-h-16 flex justify-between items-center gap-3 px-4 py-3 sm:px-6 shrink-0 admin-topbar-glass ${scrolled ? 'scrolled' : ''}`}>
            <div className="flex min-w-0 flex-col justify-center gap-0.5">
                {/* Breadcrumb */}
                <nav aria-label="Breadcrumb" className="flex items-center gap-0.5 text-[11px] text-slate-400 flex-wrap">
                    {segments.map((seg, i) => (
                        <span key={i} className="flex items-center gap-0.5">
                            {i === 0 ? (
                                seg.href ? (
                                    <Link href={seg.href} className="flex items-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-slate-100 hover:text-amber-600 transition-colors">
                                        <Home className="w-3 h-3" aria-hidden />
                                        <span>{seg.label}</span>
                                    </Link>
                                ) : (
                                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-md">
                                        <Home className="w-3 h-3" aria-hidden />
                                        <span>{seg.label}</span>
                                    </span>
                                )
                            ) : (
                                <>
                                    <ChevronRight className="w-3 h-3 text-slate-300 shrink-0" aria-hidden />
                                    {seg.href && i < segments.length - 1 ? (
                                        <Link href={seg.href} className="px-1.5 py-0.5 rounded-md hover:bg-slate-100 hover:text-amber-600 transition-colors">
                                            {seg.label}
                                        </Link>
                                    ) : (
                                        <span className={i === segments.length - 1 ? 'px-1.5 py-0.5 rounded-md text-slate-600 font-semibold' : 'px-1.5 py-0.5 rounded-md'}>
                                            {seg.label}
                                        </span>
                                    )}
                                </>
                            )}
                        </span>
                    ))}
                </nav>

                {/* Page title */}
                <div className="flex items-baseline gap-2">
                    <h1 className="font-heading font-semibold text-[17px] text-slate-900 leading-tight truncate">
                        {title}
                    </h1>
                    <span className="hidden sm:inline text-[11px] text-slate-400 font-medium">
                        Control Plane
                    </span>
                </div>
            </div>

            {/* Right actions */}
            <div className="flex shrink-0 items-center gap-2">
                <AdminGlobalSearch />

                {/* Live clock + date */}
                <div className="hidden md:flex flex-col items-end">
                    <span className="admin-clock text-[12px] font-medium font-mono text-slate-700 leading-tight tabular-nums">
                        {time}
                    </span>
                    <span className="text-[10px] text-slate-400 leading-tight">
                        {dateLabel}
                    </span>
                </div>

                {/* Regulator Radar Link */}
                <Link
                    href="/admin/radar"
                    className={`inline-flex items-center gap-1.5 transition-colors rounded-lg px-2.5 py-1.5 text-xs font-medium border focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-amber-500 ${
                        isRadarActive
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'text-slate-700 bg-white hover:bg-slate-50 border-slate-200 hover:text-slate-900'
                    }`}
                    title="Open dedicated Regulator Radar page"
                >
                    <Radio className={`w-3.5 h-3.5 ${isRadarActive ? 'text-amber-400' : 'text-slate-500'}`} aria-hidden />
                    <span>Radar</span>
                </Link>

                {/* Contextual action (page-aware) — shown on sm+, falls back to New Article */}
                {ctxAction ? (
                    <Link
                        href={ctxAction.href}
                        className={`hidden sm:inline-flex items-center gap-1.5 admin-ctx-btn rounded-xl px-3 py-2 text-xs font-semibold shadow-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-amber-500 ${ctxAction.colorClass}`}
                    >
                        <ctxAction.icon className="w-3.5 h-3.5" aria-hidden />
                        {ctxAction.label}
                    </Link>
                ) : (
                    <Link
                        href="/admin/articles/new"
                        className="hidden sm:inline-flex items-center gap-1.5 admin-ctx-btn bg-linear-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-bold text-xs rounded-xl px-3 py-2 shadow-xs transition-all focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-amber-500"
                    >
                        <PenSquare className="w-3.5 h-3.5 text-slate-950" aria-hidden />
                        <span>New Article</span>
                    </Link>
                )}

                {/* Live Site link */}
                <a
                    href="/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl px-3 py-2 transition-colors shadow-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-amber-500"
                >
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden />
                    <span className="hidden sm:inline">Live Site</span>
                </a>
            </div>
        </header>
    )
}
