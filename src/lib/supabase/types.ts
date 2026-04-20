export type UserRole = 'apprenant' | 'admin'
export type Profession = 'VTC' | 'Taxi' | 'VMDTR'

export interface Profile {
  id: string
  user_id: string
  prenom: string
  nom: string
  email: string
  profession: Profession
  role: UserRole
  created_at: string
}

export interface Module {
  id: string
  code: string // 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'
  titre: string
  description: string
  couleur: string
  ordre: number
  lecons_count?: number
}

export interface Lecon {
  id: string
  module_id: string
  titre: string
  slug: string
  html_path: string
  ordre: number
  duree_minutes: number
}

export interface Progression {
  id: string
  user_id: string
  lecon_id: string
  termine_le: string
  score_qcm: number | null
  lecon?: Lecon
}

export interface Inscription {
  id: string
  user_id: string
  module_id: string
  inscrit_le: string
  module?: Module
}
