export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-indigo-50 via-white to-sky-50">
      {/* Header */}
      <header className="px-6 py-4 flex items-center">
        <a href="/" className="flex items-center gap-2 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-indigo-700 flex items-center justify-center shadow-sm">
            <span className="text-white font-bold text-sm">D</span>
          </div>
          <span className="font-bold text-gray-900 text-lg tracking-tight group-hover:text-indigo-600 transition-colors">
            Drop Academy
          </span>
        </a>
      </header>

      {/* Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        {children}
      </main>

      <footer className="py-4 text-center text-sm text-gray-400">
        © 2025 Drop Academy · Formation T3P professionnelle
      </footer>
    </div>
  )
}
