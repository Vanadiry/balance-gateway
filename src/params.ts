export function normalizeTargets(values: string[]): string[] {
    const targets = values
        .map((value) => value.trim())
        .filter(Boolean);
    return Array.from(new Set(targets));
}
