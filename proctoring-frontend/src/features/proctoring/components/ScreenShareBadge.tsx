import { cn } from '@/lib/utils'

interface ScreenShareBadgeProps {
  isActive: boolean
}

export function ScreenShareBadge({ isActive }: ScreenShareBadgeProps) {
  return (
    <div
      className={cn(
        'flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium shadow',
        isActive
          ? 'bg-green-100 text-green-700'
          : 'animate-pulse bg-red-100 text-red-700'
      )}
    >
      <span
        className={cn(
          'h-2 w-2 rounded-full',
          isActive ? 'bg-green-500' : 'bg-red-500'
        )}
      />
      {isActive ? 'Pantalla compartida' : 'Sin pantalla compartida'}
    </div>
  )
}
