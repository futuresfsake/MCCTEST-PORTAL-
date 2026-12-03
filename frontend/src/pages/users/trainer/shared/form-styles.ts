export const inputClass =
  'w-full border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-900 focus:ring-2 focus:ring-blue-900/15 disabled:bg-slate-100'
export const labelClass = 'mb-1.5 block text-sm font-medium text-slate-700'
export const cardClass = 'border border-slate-200 bg-white shadow-sm'
export const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-950 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500'
export const secondaryButtonClass =
  'inline-flex items-center justify-center gap-1.5 border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-blue-900 transition hover:border-blue-900 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50'
export const quietButtonClass =
  'inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-blue-50 hover:text-blue-900 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent'
export const emptyClass = 'border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-600'

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.'
}
