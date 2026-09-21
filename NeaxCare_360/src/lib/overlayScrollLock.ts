type ScrollRootSnapshot = {
  el: HTMLElement
  scrollTop: number
  overflow: string
  overscrollBehavior: string
  touchAction: string
  paddingRight: string
}

type BodySnapshot = {
  htmlOverflow: string
  bodyOverflow: string
  bodyPosition: string
  bodyTop: string
  bodyWidth: string
  bodyPaddingRight: string
  windowScrollY: number
  usedFixedBody: boolean
}

const SCROLLABLE_SELECTOR = '[data-overlay-scrollable]'

let lockCount = 0
const registeredRoots = new Set<HTMLElement>()
let rootSnapshots: ScrollRootSnapshot[] = []
let bodySnapshot: BodySnapshot | null = null
let touchMoveListener: ((e: TouchEvent) => void) | null = null

function getScrollbarWidth(): number {
  return window.innerWidth - document.documentElement.clientWidth
}

function isInsideScrollableOverlay(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  return target.closest(SCROLLABLE_SELECTOR) !== null
}

function onTouchMove(e: TouchEvent): void {
  if (isInsideScrollableOverlay(e.target)) return
  e.preventDefault()
}

function applyTouchGuard(): void {
  if (touchMoveListener) return
  touchMoveListener = onTouchMove
  document.addEventListener('touchmove', touchMoveListener, { capture: true, passive: false })
}

function removeTouchGuard(): void {
  if (!touchMoveListener) return
  document.removeEventListener('touchmove', touchMoveListener, { capture: true })
  touchMoveListener = null
}

function applyLock(): void {
  const roots = [...registeredRoots].filter((el) => el.isConnected)
  const scrollbarWidth = getScrollbarWidth()

  if (roots.length > 0) {
    rootSnapshots = roots.map((el) => {
      const snapshot: ScrollRootSnapshot = {
        el,
        scrollTop: el.scrollTop,
        overflow: el.style.overflow,
        overscrollBehavior: el.style.overscrollBehavior,
        touchAction: el.style.touchAction,
        paddingRight: el.style.paddingRight,
      }
      el.style.overflow = 'hidden'
      el.style.overscrollBehavior = 'none'
      el.style.touchAction = 'none'
      if (scrollbarWidth > 0) {
        el.style.paddingRight = `${scrollbarWidth}px`
      }
      return snapshot
    })

    bodySnapshot = {
      htmlOverflow: document.documentElement.style.overflow,
      bodyOverflow: document.body.style.overflow,
      bodyPosition: document.body.style.position,
      bodyTop: document.body.style.top,
      bodyWidth: document.body.style.width,
      bodyPaddingRight: document.body.style.paddingRight,
      windowScrollY: window.scrollY,
      usedFixedBody: false,
    }

    document.documentElement.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`
    }
  } else {
    const scrollY = window.scrollY
    bodySnapshot = {
      htmlOverflow: document.documentElement.style.overflow,
      bodyOverflow: document.body.style.overflow,
      bodyPosition: document.body.style.position,
      bodyTop: document.body.style.top,
      bodyWidth: document.body.style.width,
      bodyPaddingRight: document.body.style.paddingRight,
      windowScrollY: scrollY,
      usedFixedBody: true,
    }

    document.documentElement.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    document.body.style.position = 'fixed'
    document.body.style.top = `-${scrollY}px`
    document.body.style.width = '100%'
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`
    }
  }

  applyTouchGuard()
}

function releaseLock(): void {
  removeTouchGuard()

  for (const snap of rootSnapshots) {
    if (!snap.el.isConnected) continue
    snap.el.scrollTop = snap.scrollTop
    snap.el.style.overflow = snap.overflow
    snap.el.style.overscrollBehavior = snap.overscrollBehavior
    snap.el.style.touchAction = snap.touchAction
    snap.el.style.paddingRight = snap.paddingRight
  }
  rootSnapshots = []

  if (bodySnapshot) {
    const { windowScrollY, usedFixedBody } = bodySnapshot
    document.documentElement.style.overflow = bodySnapshot.htmlOverflow
    document.body.style.overflow = bodySnapshot.bodyOverflow
    document.body.style.position = bodySnapshot.bodyPosition
    document.body.style.top = bodySnapshot.bodyTop
    document.body.style.width = bodySnapshot.bodyWidth
    document.body.style.paddingRight = bodySnapshot.bodyPaddingRight

    if (usedFixedBody) {
      window.scrollTo(0, windowScrollY)
    }
    bodySnapshot = null
  }
}

/** Register layout scroll containers (e.g. dashboard `<main>`). */
export function registerScrollLockRoot(element: HTMLElement | null): void {
  if (!element) return
  registeredRoots.add(element)
}

export function unregisterScrollLockRoot(element: HTMLElement | null): void {
  if (!element) return
  registeredRoots.delete(element)
}

/** Acquire a scroll lock slot (supports nested overlays via ref counting). */
export function acquireOverlayScrollLock(): void {
  lockCount += 1
  if (lockCount === 1) {
    applyLock()
  }
}

/** Release a scroll lock slot; restores scroll when count reaches zero. */
export function releaseOverlayScrollLock(): void {
  if (lockCount <= 0) return
  lockCount -= 1
  if (lockCount === 0) {
    releaseLock()
  }
}

export function getOverlayScrollLockCount(): number {
  return lockCount
}
