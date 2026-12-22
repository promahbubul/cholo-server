// Search text goes into a regular expression. Characters like ".", "*" or "("
// have special meaning there, so we escape them to search for them literally.
export function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
