import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Button } from '@/components/ui/button'

const MODULE_COULEURS: Record<string, string> = {
  A: 'bg-indigo-500',
  B: 'bg-violet-500',
  C: 'bg-emerald-500',
  D: 'bg-teal-500',
  E: 'bg-sky-500',
}

export default async function ModulesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: modules } = await supabase
    .from('modules')
    .select('*')
    .eq('actif', true)
    .order('ordre')

  const { data: lecons } = await supabase
    .from('lecons')
    .select('id, module_id')

  const { data: inscriptions } = await supabase
    .from('inscriptions')
    .select('module_id')
    .eq('user_id', user.id)

  const { data: progression } = await supabase
    .from('progression')
    .select('lecon_id, lecons(module_id)')
    .eq('user_id', user.id)

  const modulesInscrits = new Set(inscriptions?.map(i => i.module_id) ?? [])

  const leconsByModule: Record<string, number> = {}
  lecons?.forEach(l => {
    leconsByModule[l.module_id] = (leconsByModule[l.module_id] ?? 0) + 1
  })

  const terminesByModule: Record<string, number> = {}
  progression?.forEach((p: any) => {
    const mid = p.lecons?.module_id
    if (mid) terminesByModule[mid] = (terminesByModule[mid] ?? 0) + 1
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Mes modules</h1>
        <p className="text-gray-500 mt-1">5 modules · 45 leçons pour réussir votre T3P</p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {modules?.map((module: any) => {
          const nbLecons = leconsByModule[module.id] ?? 9
          const nbTerminees = terminesByModule[module.id] ?? 0
          const pct = nbLecons > 0 ? Math.round((nbTerminees / nbLecons) * 100) : 0
          const inscrit = modulesInscrits.has(module.id)
          const couleur = MODULE_COULEURS[module.code] ?? 'bg-gray-500'

          return (
            <Card key={module.id} className="border-0 shadow-sm hover:shadow-md transition-shadow overflow-hidden">
              <div className={`h-1.5 ${couleur}`} />
              <CardContent className="p-5">
                <div className="flex items-start gap-4">
                  <div className={`w-12 h-12 rounded-xl ${couleur} flex items-center justify-center text-white font-bold text-lg flex-shrink-0`}>
                    {module.code}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="font-semibold text-gray-900">{module.titre}</h2>
                        <p className="text-sm text-gray-500 mt-0.5">{module.description}</p>
                      </div>
                      <div className="flex-shrink-0">
                        {inscrit
                          ? <Badge className="bg-green-50 text-green-700 border-0 text-xs">✓ Inscrit</Badge>
                          : <Badge variant="outline" className="text-xs text-gray-400">Non inscrit</Badge>
                        }
                      </div>
                    </div>

                    <div className="mt-3 space-y-1.5">
                      <div className="flex justify-between text-xs text-gray-500">
                        <span>{nbTerminees} / {nbLecons} leçons terminées</span>
                        <span className="font-medium">{pct}%</span>
                      </div>
                      <Progress value={pct} className="h-2" />
                    </div>

                    <div className="mt-4 flex items-center gap-3">
                      <Link href={`/modules/${module.code}`} className="flex-1">
                        <Button size="sm" className={`w-full ${couleur} hover:opacity-90 text-white border-0`}>
                          {nbTerminees === 0 ? '🚀 Commencer' : pct === 100 ? '✓ Revoir' : '▶ Continuer'}
                        </Button>
                      </Link>
                      <span className="text-xs text-gray-400 whitespace-nowrap">
                        {nbLecons} leçons · ~{Math.round(nbLecons * 6)} min
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
