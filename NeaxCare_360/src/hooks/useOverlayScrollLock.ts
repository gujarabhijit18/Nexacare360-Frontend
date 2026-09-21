import { useEffect } from 'react'
import {
  acquireOverlayScrollLock,
  releaseOverlayScrollLock,
} from '@/lib/overlayScrollLock'

/**
 * Lock background scroll while `active` is true.
 * Safe for nested modals (ref-counted globally).
 */
export function useOverlayScrollLock(active: boolean): void {
  useEffect(() => {
    if (!active) return
    acquireOverlayScrollLock()
    return () => {
      releaseOverlayScrollLock()
    }
  }, [active])
}

/** Lock when any of the provided flags is true. */
export function useOverlayScrollLockAny(...flags: boolean[]): void {
  useOverlayScrollLock(flags.some(Boolean))
}
