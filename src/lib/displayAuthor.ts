export function displayAuthorName(authorName: string): string {
  return /atif/i.test(authorName) ? 'Lead Architect' : authorName;
}
