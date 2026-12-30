const textCollator = new Intl.Collator()

// looks each text up once: a sort compares every item many times over, and
// translating inside the comparison made the wiki tabs slow to open
export function sortByText<T>(
  items: readonly T[],
  getText: (item: T) => string
): T[] {
  return items
    .map((item) => ({ item, text: getText(item) }))
    .sort((a, b) => textCollator.compare(a.text, b.text))
    .map(({ item }) => item)
}
