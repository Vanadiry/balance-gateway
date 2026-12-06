// 实例 ID 和请求里的 target 共用同一套格式
export const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/;

export function isValidId(value: string): boolean {
    return ID_PATTERN.test(value);
}