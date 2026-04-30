import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'

const MODULE_COULEURS: Record<string, string> = {
  A: 'bg-indigo-500',
  B: 'bg-violet-500',
  C: 'bg-emerald-500',
  D: 'bg-teal-500',
  E: 'bg-sky-500',
}

const PROFESSION_LABELS: Record<string, string> = {
  VTC: '🚗 VTC',
  Taxi: '🚕 Taxi',
  VMDTR: '🛵 VMDTR',
}

export default async function StatsPage() {
  const supabase = await createClient()

  const [
    { data: modules },
    { data: apprenants },
    { data: inscriptions },
    { data: progression },
    { data: lecons },
  ] = await Promise.all([
    supabase.from('modules').select('id, code, titre').eq('actif', true).order('ordre'),
    supabase.from('profiles').select('profession, created_at').eq('role', 'apprenant'),
    supabase.from('inscriptions').select('module_id'),
    supabase.from('progression').select('lecon_id, lecons(module_id)'),
    supabase.from('lecons').select('id, module_id'),
  ])

  // Inscriptions par module
  const inscriptionsParModule: Record<string, number> = {}
  inscriptions?.forEach(i => {
    inscriptionsParModule[i.module_id] = (inscriptionsParModule[i.module_id] ?? 0) + 1
  })

  // Leçons terminées par module
  const termineesParModule: Record<string, number> = {}
  progression?.forEach((p: any) => {
    const mid = p.lecons?.module_id
    if (mid) termineesParModule[mid] = (termineesParModule[mid] ?? 0) + 1
  })

  // Leçons par module
  const leconsParModule: Record<string, number> = {}
  lecons?.forEach(l => {
    leconsParModule[l.module_id] = (leconsParModule[l.module_id] ?? 0) + 1
  })

  // Profession breakdown
  const profCount: Record<string, number> = {}
  apprenants?.forEach(a => {
    profCount[a.profession] = (profCount[a.profession] ?? 0) + 1
  })
  const total = apprenants?.length ?? 0

  // Apprenants par mois (derniers 6 mois)
  const sixMoisAgo = new Date()
  sixMoisAgo.setMonth(sixMoisAgo.getMonth() - 6)
  const parMois: Record<string, number> = {}
  apprenants?.forEach(a => {
    const d = new Date(a.created_at)
    if (d >= sixMoisAgo) {
      const key = d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' })
      parMois[key] = (parMois[key] ?? 0) + 1
    }
  })

  const maxInscrits = Math.max(...Object.values(inscriptionsParModule), 1)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900">Statistiques</h1>
        <p className="text-sm text-gray-500 mt-1">Analyse de l'activité sur la plateforme</p>
      </div>

      {/* Progression par module */}
      <Card className="border border-gray-200 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-900">Progression par module</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {modules?.map((m: any) => {
            const nbLecons = leconsParModule[m.id] ?? 9
            const nbInscriptions = inscriptionsParModule[m.id] ?? 0
            const nbTerminees = termineesParModule[m.id] ?? 0
            const maxPossible = nbInscriptions * nbLecons
            const taux = maxPossible > 0 ? Math.round((nbTerminees / maxPossible) * 100) : 0
            const couleur = MODULE_COULEURS[m.code] ?? 'bg-gray-500'

            return (
              <div key={m.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div className={`w-6 h-6 rounded ${couleur} text-white font-bold text-xs flex items-center justify-center`}>
                      {m.code}
                    </div>
                    <span className="font-medium text-gray-800">{m.titre}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-gray-400 tabular-nums">
                    <span>{nbInscriptions} inscrits</span>
                    <span className="font-semibold text-gray-700">{taux}% complété</span>
                  </div>
                </div>
                <Progress value={taux} className="h-2" />
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* Répartition professions */}
      <Card className="border border-gray-200 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-900">Répartition par profession</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {Object.entries(profCount).map(([prof, count]) => {
            const pct = total > 0 ? Math.round((count / total) * 100) : 0
            return (
              <div key={prof} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="font-medium text-gray-700">{PROFESSION_LABELS[prof] ?? prof}</span>
                  <span className="text-gray-500 tabular-nums">{count} apprenants ({pct}%)</span>
                </div>
                <Progress value={pct} className="h-2" />
              </div>
            )
          })}
          {total === 0 && <p className="text-sm text-gray-400 text-center py-4">Aucune donnée disponible.</p>}
        </CardContent>
      </Card>

      {/* Inscriptions par module (barres) */}
      <Card className="border border-gray-200 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-900">Modules les plus suivis</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {modules?.map((m: any) => {
            const nb = inscriptionsParModule[m.id] ?? 0
            const pct = Math.round((nb / maxInscrits) * 100)
            const couleur = MODULE_COULEURS[m.code] ?? 'bg-gray-400'
            return (
              <div key={m.id} className="flex items-center gap-3">
                <div className={`w-6 h-6 rounded ${couleur} text-white font-bold text-xs flex items-center justify-center flex-shrink-0`}>
                  {m.code}
                </div>
                <div className="flex-1">
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span>{m.titre}</span>
                    <span className="font-medium text-gray-700 tabular-nums">{nb}</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className={`h-full ${couleur} rounded-full transition-all`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}
