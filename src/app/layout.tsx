import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { cn } from '@/lib/utils'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

export const metadata: Metadata = {
  title: 'Drop Academy — Formation T3P',
  description: 'Préparez votre examen T3P : VTC, Taxi, VMDTR. Formation en ligne complète.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="fr" className={cn('antialiased', inter.variable)}>
      <body className="min-h-screen bg-background font-sans">
        {children}
      </body>
    </html>
  )
}
