'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'

interface InscriptionButtonProps {
  moduleId: string
  inscrit: boolean
  couleur: string
}

export function InscriptionButton({ moduleId, inscrit: initialInscrit, couleur }: InscriptionButtonProps) {
  const router = useRouter()
  const [inscrit, setInscrit] = useState(initialInscrit)
  const [loading, setLoading] = useState(false)

  async function handleToggle() {
    setLoading(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    if (inscrit) {
      await supabase
        .from('inscriptions')
        .delete()
        .eq('user_id', user.id)
        .eq('module_id', moduleId)
      setInscrit(false)
    } else {
      await supabase
        .from('inscriptions')
        .insert({ user_id: user.id, module_id: moduleId })
      setInscrit(true)
    }

    setLoading(false)
    router.refresh()
  }

  return (
    <Button
      onClick={handleToggle}
      disabled={loading}
      variant={inscrit ? 'outline' : 'default'}
      size="sm"
      className={inscrit ? 'border-gray-200 text-gray-600' : `${couleur} hover:opacity-90 text-white border-0`}
    >
      {loading ? '...' : inscrit ? 'Désinscrit' : "S'inscrire"}
    </Button>
  )
}
