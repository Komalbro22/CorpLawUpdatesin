import { getAdminSession } from '@/lib/admin-auth'
import Sidebar from '@/components/admin/Sidebar'
import TopBar from '@/components/admin/TopBar'
import AdminMain from '@/components/admin/AdminMain'
import { AdminToastProvider } from '@/components/admin/AdminToast'

export const metadata = {
    robots: {
        index: false,
        follow: false,
        googleBot: {
            index: false,
            follow: false,
        }
    }
}

import AdminMobileBottomNav from '@/components/admin/AdminMobileBottomNav'
import './admin.css'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    const session = await getAdminSession()

    if (!session) {
        return <>{children}</>
    }

    return (
        <AdminToastProvider>
            <div className="flex h-dvh flex-col lg:flex-row admin-mesh-bg" style={{ overflow: 'hidden' }}>
                <Sidebar />
                <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
                    <TopBar />
                    <AdminMain>{children}</AdminMain>
                    <AdminMobileBottomNav />
                </div>
            </div>
        </AdminToastProvider>
    )
}
