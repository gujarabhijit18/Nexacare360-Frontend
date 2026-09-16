import { Eye, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface ViewActionButtonProps {
  onClick: () => void
  title?: string
  size?: number
  variant?: 'default' | 'dark'
  className?: string
  disabled?: boolean
  loading?: boolean
}

const variantClasses = {
  default:
    'border-neutral-200 hover:bg-neutral-100 text-neutral-500 hover:text-indigo-600',
  dark: 'border-white/10 hover:bg-white/10 text-neutral-300 hover:text-white',
}

export function ViewActionButton({
  onClick,
  title = 'View Details',
  size = 12,
  variant = 'default',
  className,
  disabled,
  loading,
}: ViewActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      title={title}
      className={cn(
        'p-1.5 rounded-lg border transition-all cursor-pointer',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        variantClasses[variant],
        className
      )}
    >
      {loading ? <Loader2 size={size} className="animate-spin" /> : <Eye size={size} />}
    </button>
  )
}
