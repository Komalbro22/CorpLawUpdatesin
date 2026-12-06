import Link from 'next/link'
import type { ReactNode } from 'react'
import { Bookmark, FileCheck2, FileText, FolderArchive } from 'lucide-react'

const studioLinks = [
  { href: '/documents', label: 'Document hub', Icon: FileText },
  { href: '/documents/saved', label: 'Saved drafts', Icon: Bookmark },
  { href: '/documents/director-appointment-set', label: 'Document sets', Icon: FolderArchive },
]

export default function DocumentsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="document-studio">
      <div className="document-studio-topline">
        <div className="document-studio-brand">
          <span className="document-studio-brandmark" aria-hidden="true"><FileText size={17} /></span>
          <span>CorpLawUpdates <span className="document-studio-brand-divider">/</span> <strong>Document Studio</strong></span>
        </div>
        <nav className="document-studio-nav" aria-label="Document studio">
          {studioLinks.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className="document-studio-navlink">
              <Icon size={15} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
          <Link href="/documents#document-template-directory" className="document-studio-nav-cta">
            <FileCheck2 size={15} aria-hidden="true" />
            <span>Browse formats</span>
          </Link>
        </nav>
      </div>
      {children}
    </div>
  )
}
