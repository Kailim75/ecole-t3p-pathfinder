import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Separator } from '@/components/ui/separator'
import { LogoutButton } from '@/components/logout-button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'

const adminLinks = [
  { href: '/admin', label: 'Tableau de bord', icon: '📊' },
  { href: '/admin/apprenants', label: 'Apprenants', icon: '👥' },
  { href: '/admin/stats', label: 'Statistiques', icon: '📈' },
]

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', user.id)
    .single()

  if (profile?.role !== 'admin') redirect('/dashboard')

  const initiales = profile ? `${profile.prenom[0]}${profile.nom[0]}`.toUpperCase() : 'A'

  return (
    <div className="min-h-screen flex bg-gray-50">
      {/* Sidebar admin */}
      <aside className="hidden md:flex w-64 flex-col fixed inset-y-0 bg-gray-900 text-white z-40">
        <div className="px-5 py-5 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
            <span className="text-white font-semibold text-sm">D</span>
          </div>
          <div>
            <span className="font-semibold text-white text-sm tracking-tight">Drop Academy</span>
            <p className="text-[11px] text-gray-400 uppercase tracking-wider">Administration</p>
          </div>
        </div>
        <Separator className="bg-gray-800" />

        <nav className="flex-1 px-3 py-4 space-y-0.5" aria-label="Navigation admin">
          <p className="px-3 pt-1 pb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-500">Pilotage</p>
          {adminLinks.map(link => (
            <Link
              key={link.href}
              href={link.href}
              className="flex items-center gap-3 px-3 py-2 rounded-md text-gray-300 hover:bg-gray-800 hover:text-white transition-colors text-sm font-medium"
            >
              <span aria-hidden>{link.icon}</span>
              {link.label}
            </Link>
          ))}
          <Separator className="my-3 bg-gray-800" />
          <Link
            href="/dashboard"
            className="flex items-center gap-3 px-3 py-2 rounded-md text-gray-400 hover:bg-gray-800 hover:text-white transition-colors text-sm"
          >
            <span aria-hidden>👤</span>
            Espace apprenant
          </Link>
        </nav>

        <div className="p-3 border-t border-gray-800">
          <div className="flex items-center gap-3 mb-3 px-1">
            <Avatar className="h-8 w-8">
              <AvatarFallback className="bg-gray-700 text-gray-100 font-semibold text-xs">
                {initiales}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{profile.prenom} {profile.nom}</p>
              <Badge className="text-[10px] px-1.5 py-0 bg-gray-800 text-gray-300 border-0 mt-0.5">Admin</Badge>
            </div>
          </div>
          <LogoutButton />
        </div>
      </aside>

      {/* Mobile header */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-50 bg-gray-900 text-white px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center">
            <span className="text-white font-semibold text-xs">D</span>
          </div>
          <span className="font-semibold">Admin</span>
        </div>
        <div className="flex items-center gap-2">
          {adminLinks.map(link => (
            <Link key={link.href} href={link.href} className="p-2 text-gray-300 hover:text-white" title={link.label}>
              {link.icon}
            </Link>
          ))}
          <LogoutButton variant="icon" />
        </div>
      </header>

      <main className="flex-1 md:ml-64 pt-14 md:pt-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
          {children}
        </div>
      </main>
    </div>
  )
}
