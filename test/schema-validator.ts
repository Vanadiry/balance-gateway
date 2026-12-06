// 只实现项目 schema 用到的子集，避免为了测试引入校验依赖
// 支持的字段：type、enum、const、pattern、minimum、maximum、required、
// properties、additionalProperties、items、allOf、if/then
// format 和 default 不参与校验

type Dict = Record<string, unknown>;

function isDict(value: unknown): value is Dict {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function matchesType(type: unknown, value: unknown): boolean {
    switch (type) {
        case "object":
            return isDict(value);
        case "array":
            return Array.isArray(value);
        case "string":
            return typeof value === "string";
        case "number":
            return typeof value === "number" && Number.isFinite(value);
        case "integer":
            return typeof value === "number" && Number.isInteger(value);
        case "boolean":
            return typeof value === "boolean";
        case "null":
            return value === null;
        default:
            return true;
    }
}

function visit(schema: Dict, value: unknown, path: string, errors: string[]): void {
    if (schema.type !== undefined && !matchesType(schema.type, value)) {
        errors.push(`${path}: expected ${String(schema.type)}`);
        return;
    }

    if (Array.isArray(schema.enum) && !schema.enum.includes(value)) {
        errors.push(`${path}: not one of ${schema.enum.join(", ")}`);
    }

    if (schema.const !== undefined && value !== schema.const) {
        errors.push(`${path}: expected ${String(schema.const)}`);
    }

    if (typeof value === "string") {
        if (typeof schema.pattern === "string" && !new RegExp(schema.pattern).test(value)) {
            errors.push(`${path}: does not match ${schema.pattern}`);
        }
        if (typeof schema.minLength === "number" && value.length < schema.minLength) {
            errors.push(`${path}: shorter than ${schema.minLength}`);
        }
    }

    if (typeof value === "number") {
        if (typeof schema.minimum === "number" && value < schema.minimum) {
            errors.push(`${path}: below ${schema.minimum}`);
        }
        if (typeof schema.maximum === "number" && value > schema.maximum) {
            errors.push(`${path}: above ${schema.maximum}`);
        }
    }

    if (Array.isArray(value) && isDict(schema.items)) {
        value.forEach((item, index) => visit(schema.items as Dict, item, `${path}[${index}]`, errors));
    }

    if (isDict(value)) {
        const properties = isDict(schema.properties) ? schema.properties : {};
        const required = Array.isArray(schema.required) ? schema.required : [];

        for (const key of required) {
            if (typeof key === "string" && !(key in value)) {
                errors.push(`${path}.${key}: required`);
            }
        }

        for (const [key, item] of Object.entries(value)) {
            const child = properties[key];
            if (isDict(child)) {
                visit(child, item, `${path}.${key}`, errors);
            } else if (schema.additionalProperties === false) {
                errors.push(`${path}.${key}: not allowed`);
            } else if (isDict(schema.additionalProperties)) {
                visit(schema.additionalProperties, item, `${path}.${key}`, errors);
            }
        }
    }

    if (Array.isArray(schema.allOf)) {
        for (const sub of schema.allOf) {
            if (isDict(sub)) visit(sub, value, path, errors);
        }
    }

    if (isDict(schema.if) && isDict(schema.then)) {
        const branch: string[] = [];
        visit(schema.if, value, path, branch);
        if (branch.length === 0) visit(schema.then, value, path, errors);
    }
}

export function validate(schema: Dict, value: unknown, path = "$"): string[] {
    const errors: string[] = [];
    visit(schema, value, path, errors);
    return errors;
}