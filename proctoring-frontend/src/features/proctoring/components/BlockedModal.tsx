interface BlockedModalProps {
  reason: string
}

export function BlockedModal({ reason }: BlockedModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80"
      // No se puede cerrar — pointer events bloqueados intencionalmente
    >
      <div className="w-full max-w-sm rounded-xl border border-red-300 bg-white p-8 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
          <svg
            className="h-8 w-8 text-red-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3m0 3h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
            />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-gray-900">Sesión bloqueada</h2>
        <p className="mt-2 text-sm text-gray-600">{reason}</p>
        <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          Tu sesión fue bloqueada automáticamente. Contactá a tu docente para más información.
        </p>
      </div>
    </div>
  )
}
