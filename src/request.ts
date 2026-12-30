export function buildUrl(
  endpoint: string,
  query: Record<string, string> = {}
): URL {
  const url = new URL(endpoint);
  for (const [name, value] of Object.entries(query)) {
    url.searchParams.set(name, value);
  }
  return url;
}
