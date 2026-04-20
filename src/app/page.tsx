import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'

const modules = [
  { code: 'A', titre: 'Droit & réglementation', couleur: 'bg-indigo-500', desc: 'Cadre légal T3P, licences, obligations' },
  { code: 'B', titre: 'Gestion d\'entreprise', couleur: 'bg-violet-500', desc: 'Comptabilité, formes juridiques, TVA' },
  { code: 'C', titre: 'Sécurité routière', couleur: 'bg-emerald-500', desc: 'Code de la route, accidents, éco-conduite' },
  { code: 'D', titre: 'Français professionnel', couleur: 'bg-teal-500', desc: 'Communication client, accueil, dialogue' },
  { code: 'E', titre: 'Anglais professionnel', couleur: 'bg-sky-500', desc: 'Welcome on board, requests, goodbye' },
]

const avantages = [
  { icon: '📱', titre: '100% en ligne', desc: 'Apprenez où vous voulez, quand vous voulez, depuis votre téléphone ou ordinateur.' },
  { icon: '✅', titre: 'Suivi de progression', desc: 'Chaque leçon validée est mémorisée. Reprenez là où vous vous êtes arrêté.' },
  { icon: '📝', titre: 'QCM interactifs', desc: 'Testez vos connaissances avec des quiz corrigés et expliqués après chaque module.' },
  { icon: '🎯', titre: 'Préparation ciblée', desc: 'Contenu adapté à l\'examen officiel T3P : VTC, Taxi et VMDTR.' },
]

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-indigo-700 flex items-center justify-center shadow-sm">
              <span className="text-white font-bold text-sm">D</span>
            </div>
            <span className="font-bold text-gray-900 text-lg tracking-tight">Drop Academy</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm">Connexion</Button>
            </Link>
            <Link href="/register">
              <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white">
                S'inscrire gratuitement
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-32 pb-20 px-4 sm:px-6 bg-gradient-to-br from-indigo-900 via-indigo-800 to-indigo-700">
        <div className="max-w-4xl mx-auto text-center">
          <Badge className="mb-6 bg-indigo-100 text-indigo-700 hover:bg-indigo-100 border-0 px-4 py-1 text-sm">
            Formation officielle T3P — VTC · Taxi · VMDTR
          </Badge>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-white mb-6 leading-tight">
            Réussissez votre<br />
            <span className="text-indigo-300">examen T3P</span>
          </h1>
          <p className="text-xl text-indigo-100 mb-10 max-w-2xl mx-auto">
            5 modules complets, 45 leçons interactives et des QCM corrigés pour décrocher votre certificat de capacité professionnelle.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/register">
              <Button size="lg" className="bg-white text-indigo-700 hover:bg-indigo-50 font-semibold px-8 py-6 text-lg shadow-lg">
                Commencer maintenant — Gratuit
              </Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="outline" className="border-indigo-300 text-white hover:bg-indigo-700 hover:text-white px-8 py-6 text-lg">
                J'ai déjà un compte
              </Button>
            </Link>
          </div>
          <div className="mt-10 flex items-center justify-center gap-8 text-indigo-200 text-sm">
            <span>✓ 5 modules</span>
            <span>✓ 45 leçons</span>
            <span>✓ QCM corrigés</span>
            <span>✓ Suivi progression</span>
          </div>
        </div>
      </section>

      {/* Modules */}
      <section className="py-20 px-4 sm:px-6 bg-gray-50">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-3">Les 5 modules de l'examen T3P</h2>
            <p className="text-gray-500 text-lg">Tout le programme officiel, structuré en leçons progressives</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {modules.map((m) => (
              <Card key={m.code} className="border-0 shadow-sm hover:shadow-md transition-shadow overflow-hidden">
                <div className={`h-1.5 ${m.couleur}`} />
                <CardContent className="p-5">
                  <div className="flex items-start gap-3">
                    <div className={`w-9 h-9 rounded-lg ${m.couleur} flex items-center justify-center text-white font-bold text-sm flex-shrink-0`}>
                      {m.code}
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 mb-1">{m.titre}</h3>
                      <p className="text-sm text-gray-500">{m.desc}</p>
                      <p className="text-xs text-gray-400 mt-2">9 leçons · ~50 min</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
            {/* Bonus card */}
            <Card className="border-2 border-dashed border-gray-200 shadow-none">
              <CardContent className="p-5 flex items-center justify-center h-full text-center">
                <div>
                  <p className="text-2xl mb-2">🚀</p>
                  <p className="text-sm font-medium text-gray-500">Modules F & G bientôt disponibles</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Avantages */}
      <section className="py-20 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-3">Pourquoi Drop Academy ?</h2>
            <p className="text-gray-500 text-lg">Une formation pensée pour les professionnels du transport</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {avantages.map((a) => (
              <div key={a.titre} className="flex gap-4 p-6 rounded-xl bg-gray-50 hover:bg-indigo-50 transition-colors">
                <span className="text-3xl">{a.icon}</span>
                <div>
                  <h3 className="font-semibold text-gray-900 mb-1">{a.titre}</h3>
                  <p className="text-gray-500 text-sm">{a.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA final */}
      <section className="py-20 px-4 sm:px-6 bg-indigo-700">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Prêt à commencer ?</h2>
          <p className="text-indigo-200 text-lg mb-8">
            Rejoignez les professionnels qui se forment avec Drop Academy et réussissez votre T3P.
          </p>
          <Link href="/register">
            <Button size="lg" className="bg-white text-indigo-700 hover:bg-indigo-50 font-semibold px-10 py-6 text-lg shadow-lg">
              Créer mon compte gratuitement
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 sm:px-6 bg-gray-900 text-center text-gray-400 text-sm">
        <p>© 2025 Drop Academy · Tous droits réservés · Formation T3P professionnelle</p>
      </footer>
    </div>
  )
}
