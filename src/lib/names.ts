/** Collapses whitespace and trims, keeping the user's capitalisation. */
export function cleanPersonName(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

/** Case-insensitive identity for grouping a person's transactions. */
export function personKey(name: string): string {
  return cleanPersonName(name).toLocaleLowerCase();
}

export function initials(name: string): string {
  const parts = cleanPersonName(name).split(' ').filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function firstName(name: string): string {
  return cleanPersonName(name).split(' ')[0] || name;
}
