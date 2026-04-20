'use client'

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'

interface LogoutButtonProps {
  variant?: 'default' | 'icon'
}

export function LogoutButton({ variant = 'default' }: LogoutButtonProps) {
  const router = useRouter()

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  if (variant === 'icon') {
    return (
      <button
        onClick={handleLogout}
        className="p-2 text-gray-500 hover:text-red-500 transition-colors"
        title="Se déconnecter"
      >
        🚪
      </button>
    )
  }

  return (
    <Button
      onClick={handleLogout}
      variant="ghost"
      size="sm"
      className="w-full justify-start text-gray-500 hover:text-red-500 hover:bg-red-50 text-sm"
    >
      <span className="mr-2">🚪</span>
      Se déconnecter
    </Button>
  )
}
