export function parseTargets(value: string): string[] | undefined {
    const targets = value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

    if (targets.length === 0) return undefined;
    return Array.from(new Set(targets));
}

export function normalizeTargets(value: unknown): string[] | undefined {
    if (typeof value === "string") return parseTargets(value);
    if (!Array.isArray(value)) return undefined;

    const targets = value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean);

    if (targets.length === 0) return undefined;
    return Array.from(new Set(targets));
}

export function parseRefresh(value: unknown): boolean {
    if (typeof value === "boolean") return value;
    if (typeof value !== "string") return false;
    return value === "1" || value.toLowerCase() === "true";
}
