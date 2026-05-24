export const pageTransition = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.35, ease: [0.4, 0, 0.2, 1] as const },
}

export const cardHover = {
  whileHover: { y: -4, scale: 1.01 },
  transition: { type: 'spring' as const, stiffness: 400, damping: 25 },
}

export const staggerChildren = {
  animate: { transition: { staggerChildren: 0.08 } },
}

export const floatLoop = {
  animate: { y: [0, -8, 0] },
  transition: { duration: 4, repeat: Infinity, ease: 'easeInOut' as const },
}

export const fadeIn = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: { duration: 0.4 },
}
