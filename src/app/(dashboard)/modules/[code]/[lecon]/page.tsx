import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { LeconViewer } from '@/components/lecon-viewer'

export default async function LeconPage({
  params,
}: {
  params: { code: string; lecon: string }
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const code = params.code.toUpperCase()

  const { data: module } = await supabase
    .from('modules')
    .select('*')
    .eq('code', code)
    .single()

  if (!module) notFound()

  const { data: lecon } = await supabase
    .from('lecons')
    .select('*')
    .eq('module_id', module.id)
    .eq('slug', params.lecon)
    .single()

  if (!lecon) notFound()

  // Leçon précédente et suivante
  const { data: lecons } = await supabase
    .from('lecons')
    .select('id, slug, titre, ordre')
    .eq('module_id', module.id)
    .order('ordre')

  const idx = lecons?.findIndex(l => l.id === lecon.id) ?? -1
  const precedente = idx > 0 ? lecons![idx - 1] : null
  const suivante = idx >= 0 && idx < (lecons?.length ?? 0) - 1 ? lecons![idx + 1] : null

  // Vérifier si déjà terminée
  const { data: progressionExist } = await supabase
    .from('progression')
    .select('id')
    .eq('user_id', user.id)
    .eq('lecon_id', lecon.id)
    .single()

  return (
    <LeconViewer
      lecon={lecon}
      module={module}
      userId={user.id}
      dejaTerminee={!!progressionExist}
      precedente={precedente}
      suivante={suivante}
      moduleCode={code}
    />
  )
}
