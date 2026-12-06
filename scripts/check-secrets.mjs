// 扫描 git 跟踪文件里的密钥特征
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const PATTERNS = [
    [/AKLT[A-Za-z0-9]{8,}/, "volcengine-access-key"],
    [/LTAI[A-Za-z0-9]{8,}/, "aliyun-access-key"],
    [/sk-[A-Za-z0-9_-]{16,}/, "api-key"],
    [/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, "private-key"],
    [/AKIA[0-9A-Z]{16}/, "aws-access-key"],
];
const ALLOW_FILE = "secret-scan: allow-file";
const ALLOW_LINE = "secret-scan: allow";

const files = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { encoding: "utf8" },
)
    .split("\0")
    .filter(Boolean);

let failed = false;

for (const file of files) {
    let text;
    try {
        text = readFileSync(file, "utf8");
    } catch {
        continue;
    }
    if (text.includes("\0")) continue;
    if (text.includes(ALLOW_FILE)) continue;

    const lines = text.split("\n");
    for (let index = 0; index < lines.length; index += 1) {
        const line = lines[index];
        if (line.includes(ALLOW_LINE)) continue;
        for (const [pattern, name] of PATTERNS) {
            if (pattern.test(line)) {
                console.error(`${file}:${index + 1} ${name}`);
                failed = true;
            }
        }
    }
}

if (failed) {
    console.error("secret scan failed");
    process.exit(1);
}

console.log("secret scan passed");
