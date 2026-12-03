/** The key's letter, for a shortcut; where the layout has another alphabet's on it, the one a Latin layout has there. */
export const letterOf = ({ key, code }: KeyboardEvent): string => (key.length === 1 && key > '~' && /^Key[A-Z]$/.test(code) ? code.slice(3) : key).toLowerCase();
