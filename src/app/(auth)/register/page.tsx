'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'

type Profession = 'VTC' | 'Taxi' | 'VMDTR'

const professions: { value: Profession; label: string; desc: string }[] = [
  { value: 'VTC', label: 'VTC', desc: 'Véhicule de Tourisme avec Chauffeur' },
  { value: 'Taxi', label: 'Taxi', desc: 'Taxi conventionné' },
  { value: 'VMDTR', label: 'VMDTR', desc: 'Véhicule Motorisé à Deux ou Trois Roues' },
]

export default function RegisterPage() {
  const router = useRouter()
  const [form, setForm] = useState({
    prenom: '',
    nom: '',
    email: '',
    password: '',
    profession: 'VTC' as Profession,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const supabase = createClient()
    const { error } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        data: {
          prenom: form.prenom,
          nom: form.nom,
          profession: form.profession,
        },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (error) {
      setError(
        error.message.includes('already registered')
          ? 'Cet email est déjà utilisé. Essayez de vous connecter.'
          : error.message
      )
      setLoading(false)
    } else {
      // Le trigger Supabase crée automatiquement le profil
      setSuccess(true)
      setLoading(false)
      // Redirection après 2 secondes
      setTimeout(() => router.push('/dashboard'), 2000)
    }
  }

  if (success) {
    return (
      <Card className="w-full max-w-md shadow-xl border-0">
        <CardContent className="pt-10 pb-8 text-center">
          <div className="text-5xl mb-4">🎉</div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Compte créé avec succès !</h2>
          <p className="text-gray-500 text-sm">Redirection vers votre espace formation…</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full max-w-md shadow-xl border-0">
      <CardHeader className="text-center pb-2">
        <CardTitle className="text-2xl font-bold text-gray-900">Créer un compte</CardTitle>
        <CardDescription className="text-gray-500">
          Inscription gratuite — Formation T3P complète
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-4">
        <form onSubmit={handleRegister} className="space-y-4">
          {error && (
            <Alert variant="destructive" className="py-2">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Prénom + Nom côte à côte */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="prenom">Prénom</Label>
              <Input
                id="prenom"
                name="prenom"
                placeholder="Mohamed"
                value={form.prenom}
                onChange={handleChange}
                required
                className="h-11"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nom">Nom</Label>
              <Input
                id="nom"
                name="nom"
                placeholder="Dupont"
                value={form.nom}
                onChange={handleChange}
                required
                className="h-11"
              />
            </div>
          </div>

          {/* Profession */}
          <div className="space-y-1.5">
            <Label>Votre profession</Label>
            <div className="grid grid-cols-3 gap-2">
              {professions.map((p) => (
                <label
                  key={p.value}
                  className={`cursor-pointer rounded-lg border-2 p-3 text-center transition-all ${
                    form.profession === p.value
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-gray-200 text-gray-600 hover:border-gray-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="profession"
                    value={p.value}
                    checked={form.profession === p.value}
                    onChange={handleChange}
                    className="sr-only"
                  />
                  <div className="font-semibold text-sm">{p.label}</div>
                  <div className="text-xs mt-0.5 opacity-70 leading-tight">{p.desc}</div>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Adresse email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="vous@exemple.com"
              value={form.email}
              onChange={handleChange}
              required
              autoComplete="email"
              className="h-11"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Mot de passe</Label>
            <Input
              id="password"
              name="password"
              type="password"
              placeholder="Minimum 8 caractères"
              value={form.password}
              onChange={handleChange}
              required
              minLength={8}
              autoComplete="new-password"
              className="h-11"
            />
          </div>

          <Button
            type="submit"
            className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white font-medium"
            disabled={loading}
          >
            {loading ? 'Création en cours…' : 'Créer mon compte'}
          </Button>

          <p className="text-xs text-gray-400 text-center">
            En vous inscrivant, vous acceptez nos conditions d'utilisation.
          </p>
        </form>

        <p className="mt-4 text-center text-sm text-gray-500">
          Déjà un compte ?{' '}
          <Link href="/login" className="text-indigo-600 font-medium hover:underline">
            Se connecter
          </Link>
        </p>
      </CardContent>
    </Card>
  )
}
