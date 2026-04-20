'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

const COULEURS: Record<string, { bg: string; border: string }> = {
  A: { bg: 'bg-indigo-600', border: 'border-indigo-200' },
  B: { bg: 'bg-violet-600', border: 'border-violet-200' },
  C: { bg: 'bg-emerald-600', border: 'border-emerald-200' },
  D: { bg: 'bg-teal-600', border: 'border-teal-200' },
  E: { bg: 'bg-sky-600', border: 'border-sky-200' },
}

interface Lecon {
  id: string
  titre: string
  slug: string
  html_path: string
  ordre: number
  duree_minutes: number
}

interface Module {
  id: string
  code: string
  titre: string
}

interface Props {
  lecon: Lecon
  module: Module
  userId: string
  dejaTerminee: boolean
  precedente: { slug: string; titre: string; ordre: number } | null
  suivante: { slug: string; titre: string; ordre: number } | null
  moduleCode: string
}

export function LeconViewer({
  lecon,
  module,
  userId,
  dejaTerminee: initialTerminee,
  precedente,
  suivante,
  moduleCode,
}: Props) {
  const router = useRouter()
  const [terminee, setTerminee] = useState(initialTerminee)
  const [loading, setLoading] = useState(false)
  const couleurs = COULEURS[moduleCode] ?? { bg: 'bg-gray-600', border: 'border-gray-200' }

  async function marquerTerminee() {
    if (terminee) return
    setLoading(true)
    const supabase = createClient()
    await supabase.from('progression').upsert({
      user_id: userId,
      lecon_id: lecon.id,
      termine_le: new Date().toISOString(),
    })
    setTerminee(true)
    setLoading(false)
    router.refresh()
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] md:h-screen -m-4 sm:-m-6 md:-mx-6 md:-my-8">
      {/* Barre de navigation de la leçon */}
      <div className="flex-shrink-0 bg-white border-b border-gray-100 px-4 py-2.5 flex items-center gap-3 shadow-sm">
        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 text-sm text-gray-400 min-w-0">
          <Link href="/modules" className="hover:text-gray-600 hidden sm:block">Modules</Link>
          <span className="hidden sm:block">›</span>
          <Link href={`/modules/${moduleCode}`} className="hover:text-gray-600 truncate max-w-[120px] sm:max-w-none">
            Module {moduleCode}
          </Link>
          <span>›</span>
          <span className="text-gray-700 font-medium truncate">L{lecon.ordre}. {lecon.titre}</span>
        </div>

        <div className="ml-auto flex items-center gap-2 flex-shrink-0">
          <span className="text-xs text-gray-400 hidden sm:block">~{lecon.duree_minutes} min</span>
          {terminee ? (
            <Badge className="bg-green-50 text-green-600 border-0 text-xs">✓ Terminée</Badge>
          ) : (
            <Button
              size="sm"
              onClick={marquerTerminee}
              disabled={loading}
              className={`${couleurs.bg} hover:opacity-90 text-white border-0 text-xs h-8`}
            >
              {loading ? '...' : '✓ Marquer terminée'}
            </Button>
          )}
        </div>
      </div>

      {/* iframe — contenu HTML */}
      <div className="flex-1 overflow-hidden">
        <iframe
          src={lecon.html_path}
          className="w-full h-full border-0"
          title={lecon.titre}
          loading="lazy"
        />
      </div>

      {/* Navigation leçon précédente/suivante */}
      <div className={`flex-shrink-0 bg-white border-t ${couleurs.border} px-4 py-3 flex items-center justify-between gap-3`}>
        <div>
          {precedente ? (
            <Link href={`/modules/${moduleCode}/${precedente.slug}`}>
              <Button variant="outline" size="sm" className="text-gray-600 border-gray-200">
                ‹ L{precedente.ordre}. {precedente.titre.slice(0, 20)}{precedente.titre.length > 20 ? '…' : ''}
              </Button>
            </Link>
          ) : (
            <Link href={`/modules/${moduleCode}`}>
              <Button variant="outline" size="sm" className="text-gray-500 border-gray-200">
                ‹ Retour au module
              </Button>
            </Link>
          )}
        </div>

        <div>
          {suivante ? (
            <Link href={`/modules/${moduleCode}/${suivante.slug}`}>
              <Button
                size="sm"
                onClick={marquerTerminee}
                className={`${couleurs.bg} hover:opacity-90 text-white border-0`}
              >
                L{suivante.ordre}. {suivante.titre.slice(0, 20)}{suivante.titre.length > 20 ? '…' : ''} ›
              </Button>
            </Link>
          ) : (
            <Link href={`/modules/${moduleCode}`}>
              <Button
                size="sm"
                onClick={marquerTerminee}
                className={`${couleurs.bg} hover:opacity-90 text-white border-0`}
              >
                ✓ Terminer le module
              </Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
