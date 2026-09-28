/** Title-case each word for display (e.g. "abhijeet" → "Abhijeet", "pune" → "Pune"). */
export function toTitleCase(value: string | null | undefined): string {
  if (!value?.trim()) return '';

  return value
    .trim()
    .split(/\s+/)
    .map((word) =>
      word
        .split(/([-'])/)
        .map((part) => {
          if (part === '-' || part === "'") return part;
          if (!part) return part;
          return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
        })
        .join('')
    )
    .join(' ');
}
