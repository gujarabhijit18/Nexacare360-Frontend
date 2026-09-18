import { useLayoutEffect, type RefObject } from 'react'
import {
  registerScrollLockRoot,
  unregisterScrollLockRoot,
} from '@/lib/overlayScrollLock'

/** Attach a layout scroll root (typically `<main>`) to the global lock manager. */
export function useRegisterScrollLockRoot(ref: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    registerScrollLockRoot(el)
    return () => {
      unregisterScrollLockRoot(el)
    }
  }, [ref])
}
