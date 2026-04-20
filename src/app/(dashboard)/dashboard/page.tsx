import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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

const MODULE_COULEURS_LIGHT: Record<string, string> = {
  A: 'bg-indigo-50 text-indigo-700',
  B: 'bg-violet-50 text-violet-700',
  C: 'bg-emerald-50 text-emerald-700',
  D: 'bg-teal-50 text-teal-700',
  E: 'bg-sky-50 text-sky-700',
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', user.id)
    .single()

  // Tous les modules
  const { data: modules } = await supabase
    .from('modules')
    .select('*, lecons(count)')
    .eq('actif', true)
    .order('ordre')

  // Inscriptions de l'utilisateur
  const { data: inscriptions } = await supabase
    .from('inscriptions')
    .select('module_id')
    .eq('user_id', user.id)

  const modulesInscrits = new Set(inscriptions?.map(i => i.module_id) ?? [])

  // Progression
  const { data: progression } = await supabase
    .from('progression')
    .select('lecon_id, lecons(module_id)')
    .eq('user_id', user.id)

  // Calcul leçons terminées par module
  const leconsByModule: Record<string, number> = {}
  progression?.forEach((p: any) => {
    const mid = p.lecons?.module_id
    if (mid) leconsByModule[mid] = (leconsByModule[mid] ?? 0) + 1
  })

  const totalLecons = modules?.reduce((acc, m) => acc + (m.lecons?.[0]?.count ?? 9), 0) ?? 45
  const totalTerminees = Object.values(leconsByModule).reduce((a, b) => a + b, 0)
  const progressionGlobale = totalLecons > 0 ? Math.round((totalTerminees / totalLecons) * 100) : 0

  return (
    <div className="space-y-8">
      {/* Header de bienvenue */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Bonjour, {profile?.prenom} 👋
        </h1>
        <p className="text-gray-500 mt-1">
          Continuez votre préparation à l'examen T3P · Profession : <strong>{profile?.profession}</strong>
        </p>
      </div>

      {/* Stats globales */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-0 shadow-sm">
          <CardContent className="p-5">
            <p className="text-sm text-gray-500 mb-1">Progression globale</p>
            <p className="text-3xl font-bold text-gray-900">{progressionGlobale}%</p>
            <Progress value={progressionGlobale} className="mt-2 h-1.5" />
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-5">
            <p className="text-sm text-gray-500 mb-1">Leçons terminées</p>
            <p className="text-3xl font-bold text-gray-900">{totalTerminees}</p>
            <p className="text-xs text-gray-400 mt-1">sur {totalLecons} leçons</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-5">
            <p className="text-sm text-gray-500 mb-1">Modules inscrits</p>
            <p className="text-3xl font-bold text-gray-900">{modulesInscrits.size}</p>
            <p className="text-xs text-gray-400 mt-1">sur {modules?.length ?? 5} modules</p>
          </CardContent>
        </Card>
      </div>

      {/* Modules */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Modules de formation</h2>
          <Link href="/modules">
            <Button variant="ghost" size="sm" className="text-indigo-600 hover:text-indigo-700">
              Voir tout →
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {modules?.map((module: any) => {
            const nbLecons = module.lecons?.[0]?.count ?? 9
            const nbTerminees = leconsByModule[module.id] ?? 0
            const pct = nbLecons > 0 ? Math.round((nbTerminees / nbLecons) * 100) : 0
            const inscrit = modulesInscrits.has(module.id)
            const couleur = MODULE_COULEURS[module.code] ?? 'bg-gray-500'
            const couleurLight = MODULE_COULEURS_LIGHT[module.code] ?? 'bg-gray-50 text-gray-700'

            return (
              <Card key={module.id} className="border-0 shadow-sm hover:shadow-md transition-shadow overflow-hidden">
                <div className={`h-1 ${couleur}`} />
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-lg ${couleur} flex items-center justify-center text-white font-bold text-sm flex-shrink-0`}>
                        {module.code}
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 text-sm leading-tight">{module.titre}</h3>
                        <p className="text-xs text-gray-400 mt-0.5">{nbLecons} leçons</p>
                      </div>
                    </div>
                    {inscrit ? (
                      <Badge className={`text-xs border-0 ${couleurLight}`}>Inscrit</Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs text-gray-400">Non inscrit</Badge>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>{nbTerminees}/{nbLecons} leçons</span>
                      <span>{pct}%</span>
                    </div>
                    <Progress value={pct} className="h-1.5" />
                  </div>

                  <Link href={`/modules/${module.code}`}>
                    <Button
                      size="sm"
                      className={`mt-4 w-full ${couleur} hover:opacity-90 text-white border-0`}
                    >
                      {nbTerminees === 0 ? 'Commencer' : pct === 100 ? '✓ Terminé' : 'Continuer'}
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>
    </div>
  )
}
