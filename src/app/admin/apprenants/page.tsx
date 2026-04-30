import { createClient } from '@/lib/supabase/server'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'

const PROFESSION_COLORS: Record<string, string> = {
  VTC: 'bg-indigo-50 text-indigo-700',
  Taxi: 'bg-violet-50 text-violet-700',
  VMDTR: 'bg-emerald-50 text-emerald-700',
}

export default async function ApprenantsPage() {
  const supabase = await createClient()

  const { data: apprenants } = await supabase
    .from('profiles')
    .select('*')
    .eq('role', 'apprenant')
    .order('created_at', { ascending: false })

  const { data: inscriptions } = await supabase
    .from('inscriptions')
    .select('user_id, module_id')

  const { data: progression } = await supabase
    .from('progression')
    .select('user_id, lecon_id')

  // Regrouper par user_id
  const inscriptionsParUser: Record<string, number> = {}
  inscriptions?.forEach(i => {
    inscriptionsParUser[i.user_id] = (inscriptionsParUser[i.user_id] ?? 0) + 1
  })

  const progressionParUser: Record<string, number> = {}
  progression?.forEach(p => {
    progressionParUser[p.user_id] = (progressionParUser[p.user_id] ?? 0) + 1
  })

  const TOTAL_LECONS = 45

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">Apprenants</h1>
          <p className="text-sm text-gray-500 mt-1 tabular-nums">{apprenants?.length ?? 0} apprenants inscrits</p>
        </div>
      </div>

      {apprenants && apprenants.length > 0 ? (
        <div className="space-y-3">
          {apprenants.map((apprenant: any) => {
            const nbInscrits = inscriptionsParUser[apprenant.user_id] ?? 0
            const nbTerminees = progressionParUser[apprenant.user_id] ?? 0
            const pct = Math.round((nbTerminees / TOTAL_LECONS) * 100)

            return (
              <Card key={apprenant.id} className="border border-gray-200 shadow-none">
                <CardContent className="p-5">
                  <div className="flex items-start gap-4">
                    {/* Avatar */}
                    <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-700 font-semibold text-sm flex-shrink-0">
                      {apprenant.prenom[0]}{apprenant.nom[0]}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-gray-900">
                            {apprenant.prenom} {apprenant.nom}
                          </p>
                          <p className="text-sm text-gray-400">{apprenant.email}</p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <Badge className={`text-xs font-normal border-0 ${PROFESSION_COLORS[apprenant.profession] ?? 'bg-gray-50 text-gray-600'}`}>
                            {apprenant.profession}
                          </Badge>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <p className="text-gray-400 text-xs">Modules inscrits</p>
                          <p className="font-semibold tabular-nums text-gray-800">{nbInscrits} / 5</p>
                        </div>
                        <div>
                          <p className="text-gray-400 text-xs">Leçons terminées</p>
                          <p className="font-semibold tabular-nums text-gray-800">{nbTerminees} / {TOTAL_LECONS}</p>
                        </div>
                        <div>
                          <p className="text-gray-400 text-xs">Progression</p>
                          <p className="font-semibold tabular-nums text-gray-800">{pct}%</p>
                        </div>
                      </div>

                      <Progress value={pct} className="mt-2 h-1.5" />

                      <p className="text-xs text-gray-400 mt-2">
                        Inscrit le {new Date(apprenant.created_at).toLocaleDateString('fr-FR', {
                          day: 'numeric', month: 'long', year: 'numeric'
                        })}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      ) : (
        <Card className="border border-gray-200 shadow-none">
          <CardContent className="py-16 text-center">
            <p className="text-4xl mb-3" aria-hidden>👥</p>
            <p className="text-sm text-gray-500">Aucun apprenant inscrit pour l'instant.</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
