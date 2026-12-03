import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CircleCheck } from 'lucide-react'
import Header from '../../../../components/layout/Header'
import Sidebar from '../../../../components/layout/Sidebar'
import Footer from '../../../../components/layout/Footer'

interface PageTools {
  params: URLSearchParams
  /** Changes the choices kept in the address. An empty value removes one. */
  update: (changes: Record<string, string | null>) => void
  showToast: (message: string) => void
}

/** The frame shared by the Competencies and Grading pages. */
export default function TrainingPage({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: (tools: PageTools) => ReactNode
}) {
  const [params, setParams] = useSearchParams()
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const update = useCallback(
    (changes: Record<string, string | null>) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value)
            else next.delete(key)
          }
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Header />
      <div className="relative flex min-h-0 flex-1">
        <Sidebar variant="trainer" />
        <main className="min-w-0 flex-1">
          <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-800">Training</p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">{title}</h1>
            <p className="mb-8 mt-3 max-w-2xl leading-7 text-slate-600">{description}</p>
            {children({ params, update, showToast: setToast })}
          </section>
        </main>
      </div>
      <Footer />
      {toast && (
        <div role="status" className="fixed bottom-6 right-6 z-[60] flex items-center gap-3 bg-slate-900 px-5 py-3.5 text-sm font-medium text-white shadow-xl">
          <CircleCheck size={18} aria-hidden="true" className="text-green-400" />
          {toast}
        </div>
      )}
    </div>
  )
}
