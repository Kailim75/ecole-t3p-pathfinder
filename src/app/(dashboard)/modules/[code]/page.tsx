import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Button } from '@/components/ui/button'
import { InscriptionButton } from '@/components/inscription-button'

const COULEURS: Record<string, { bg: string; light: string; text: string }> = {
  A: { bg: 'bg-indigo-500', light: 'bg-indigo-50', text: 'text-indigo-700' },
  B: { bg: 'bg-violet-500', light: 'bg-violet-50', text: 'text-violet-700' },
  C: { bg: 'bg-emerald-500', light: 'bg-emerald-50', text: 'text-emerald-700' },
  D: { bg: 'bg-teal-500', light: 'bg-teal-50', text: 'text-teal-700' },
  E: { bg: 'bg-sky-500', light: 'bg-sky-50', text: 'text-sky-700' },
}

export default async function ModuleDetailPage({
  params,
}: {
  params: { code: string }
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const code = params.code.toUpperCase()
  const couleurs = COULEURS[code] ?? { bg: 'bg-gray-500', light: 'bg-gray-50', text: 'text-gray-700' }

  const { data: module } = await supabase
    .from('modules')
    .select('*')
    .eq('code', code)
    .single()

  if (!module) notFound()

  const { data: lecons } = await supabase
    .from('lecons')
    .select('*')
    .eq('module_id', module.id)
    .order('ordre')

  const { data: inscription } = await supabase
    .from('inscriptions')
    .select('id')
    .eq('user_id', user.id)
    .eq('module_id', module.id)
    .single()

  const { data: progression } = await supabase
    .from('progression')
    .select('lecon_id')
    .eq('user_id', user.id)
    .in('lecon_id', lecons?.map(l => l.id) ?? [])

  const terminees = new Set(progression?.map(p => p.lecon_id) ?? [])
  const nbTerminees = terminees.size
  const nbLecons = lecons?.length ?? 0
  const pct = nbLecons > 0 ? Math.round((nbTerminees / nbLecons) * 100) : 0

  // Trouver la prochaine leçon non terminée
  const prochaine = lecons?.find(l => !terminees.has(l.id))

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav className="text-sm text-gray-400 flex items-center gap-2">
        <Link href="/modules" className="hover:text-gray-600">Modules</Link>
        <span>›</span>
        <span className="text-gray-700 font-medium">Module {code}</span>
      </nav>

      {/* Header du module */}
      <Card className="border-0 shadow-sm overflow-hidden">
        <div className={`h-2 ${couleurs.bg}`} />
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className={`w-14 h-14 rounded-xl ${couleurs.bg} flex items-center justify-center text-white font-bold text-xl flex-shrink-0`}>
              {code}
            </div>
            <div className="flex-1">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-gray-900">{module.titre}</h1>
                  <p className="text-gray-500 text-sm mt-1">{module.description}</p>
                </div>
                <InscriptionButton
                  moduleId={module.id}
                  inscrit={!!inscription}
                  couleur={couleurs.bg}
                />
              </div>
              <div className="mt-4 space-y-1.5">
                <div className="flex justify-between text-sm text-gray-500">
                  <span>{nbTerminees} / {nbLecons} leçons terminées</span>
                  <span className="font-semibold">{pct}%</span>
                </div>
                <Progress value={pct} className="h-2" />
              </div>
              {prochaine && (
                <div className="mt-4">
                  <Link href={`/modules/${code}/${prochaine.slug}`}>
                    <Button className={`${couleurs.bg} hover:opacity-90 text-white border-0`}>
                      {nbTerminees === 0 ? '🚀 Commencer le module' : '▶ Reprendre — Leçon ' + prochaine.ordre}
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Liste des leçons */}
      <div>
        <h2 className="text-base font-semibold text-gray-900 mb-3">
          Leçons du module ({nbLecons})
        </h2>
        <div className="space-y-2">
          {lecons?.map((lecon: any) => {
            const termine = terminees.has(lecon.id)
            return (
              <Link key={lecon.id} href={`/modules/${code}/${lecon.slug}`}>
                <Card className={`border-0 shadow-sm hover:shadow-md transition-all cursor-pointer ${termine ? 'opacity-80' : ''}`}>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      {/* Numéro/Check */}
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold flex-shrink-0 ${
                        termine
                          ? 'bg-green-100 text-green-600'
                          : `${couleurs.light} ${couleurs.text}`
                      }`}>
                        {termine ? '✓' : lecon.ordre}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`font-medium text-sm ${termine ? 'text-gray-400 line-through' : 'text-gray-900'}`}>
                          {lecon.titre}
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">~{lecon.duree_minutes} min</p>
                      </div>
                      {termine && (
                        <Badge className="bg-green-50 text-green-600 border-0 text-xs">Terminé</Badge>
                      )}
                      <span className="text-gray-300 text-sm">›</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
