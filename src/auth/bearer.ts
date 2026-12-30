export function bearerHeaders(
  token: string,
  header = "Authorization",
  prefix = "Bearer "
): Record<string, string> {
  return { [header]: `${prefix}${token}` };
}
