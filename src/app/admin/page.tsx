import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

const MODULE_CODES = ['A', 'B', 'C', 'D', 'E']
const MODULE_COULEURS: Record<string, string> = {
  A: 'bg-indigo-500',
  B: 'bg-violet-500',
  C: 'bg-emerald-500',
  D: 'bg-teal-500',
  E: 'bg-sky-500',
}

export default async function AdminPage() {
  const supabase = await createClient()

  // Stats globales
  const [
    { count: nbApprenants },
    { count: nbInscriptions },
    { count: nbProgressions },
    { data: modules },
  ] = await Promise.all([
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'apprenant'),
    supabase.from('inscriptions').select('*', { count: 'exact', head: true }),
    supabase.from('progression').select('*', { count: 'exact', head: true }),
    supabase.from('modules').select('*, lecons(count), inscriptions(count)').eq('actif', true).order('ordre'),
  ])

  // Derniers inscrits
  const { data: derniers } = await supabase
    .from('profiles')
    .select('*')
    .eq('role', 'apprenant')
    .order('created_at', { ascending: false })
    .limit(5)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900">Tableau de bord</h1>
        <p className="text-sm text-gray-500 mt-1">Vue d'ensemble de la plateforme</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="border border-gray-200 shadow-none">
          <CardContent className="p-5">
            <p className="text-xs font-medium text-gray-500">Apprenants inscrits</p>
            <p className="text-3xl font-semibold tabular-nums text-gray-900 mt-1">{nbApprenants ?? 0}</p>
          </CardContent>
        </Card>
        <Card className="border border-gray-200 shadow-none">
          <CardContent className="p-5">
            <p className="text-xs font-medium text-gray-500">Inscriptions modules</p>
            <p className="text-3xl font-semibold tabular-nums text-gray-900 mt-1">{nbInscriptions ?? 0}</p>
          </CardContent>
        </Card>
        <Card className="border border-gray-200 shadow-none">
          <CardContent className="p-5">
            <p className="text-xs font-medium text-gray-500">Leçons complétées</p>
            <p className="text-3xl font-semibold tabular-nums text-gray-900 mt-1">{nbProgressions ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      {/* Modules */}
      <Card className="border border-gray-200 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-900">Modules — Activité</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {modules?.map((m: any) => (
              <div key={m.id} className="flex items-center gap-3">
                <div className={`w-7 h-7 rounded-lg ${MODULE_COULEURS[m.code] ?? 'bg-gray-500'} flex items-center justify-center text-white font-bold text-xs flex-shrink-0`}>
                  {m.code}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate">{m.titre}</p>
                </div>
                <div className="flex items-center gap-3 text-sm text-gray-500 tabular-nums">
                  <span>{m.inscriptions?.[0]?.count ?? 0} inscrits</span>
                  <span className="text-gray-300">|</span>
                  <span>{m.lecons?.[0]?.count ?? 0} leçons</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Derniers apprenants */}
      <Card className="border border-gray-200 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-900">Derniers apprenants inscrits</CardTitle>
        </CardHeader>
        <CardContent>
          {derniers && derniers.length > 0 ? (
            <div className="space-y-3">
              {derniers.map((p: any) => (
                <div key={p.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-700 font-semibold text-sm">
                      {p.prenom[0]}{p.nom[0]}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-800">{p.prenom} {p.nom}</p>
                      <p className="text-xs text-gray-400">{p.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs font-normal">{p.profession}</Badge>
                    <span className="text-xs text-gray-400 tabular-nums">
                      {new Date(p.created_at).toLocaleDateString('fr-FR')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400 text-center py-4">Aucun apprenant pour l'instant.</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
