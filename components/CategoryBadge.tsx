import { Category } from '@/types'

const colorMap: Record<string, string> = {
    MCA: 'bg-blue-600',
    SEBI: 'bg-emerald-700',
    RBI: 'bg-violet-600',
    NCLT: 'bg-orange-800',
    IBC: 'bg-red-700',
    FEMA: 'bg-teal-700',
    CCI: 'bg-indigo-600',
    LABOUR: 'bg-amber-700',
    IFSCA: 'bg-cyan-700',
    TAXATION: 'bg-rose-700',
    GENERAL: 'bg-slate-600',
}

export default function CategoryBadge({ category, className = '' }: { category: Category | string, className?: string }) {
    const key = (category || 'GENERAL').toUpperCase()
    const bgClass = colorMap[key] || 'bg-slate-600'
    return (
        <span
            className={`inline-block text-white rounded-full px-2 py-0.5 text-xs font-semibold ${bgClass} ${className}`}
        >
            {key === 'TAXATION' ? 'Taxation' : category}
        </span>
    )
}
