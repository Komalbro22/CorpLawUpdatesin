'use client'

import { usePathname } from 'next/navigation'

/**
 * Renders the outer <main id="main-content"> landmark only on public pages.
 * On /admin/* routes, <AdminMain> provides the <main id="main-content"> landmark
 * so <Sidebar>, <TopBar>, and <AdminMobileBottomNav> are not trapped inside <main>.
 */
export default function PublicMain({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || ''
  if (pathname.startsWith('/admin')) {
    return <div className="grow flex flex-col outline-hidden overflow-x-clip">{children}</div>
  }
  return (
    <main id="main-content" tabIndex={-1} className="grow outline-hidden overflow-x-clip">
      {children}
    </main>
  )
}
