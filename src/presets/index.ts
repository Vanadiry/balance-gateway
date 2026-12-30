import type { Preset } from "../types";
import { ali } from "./ali";
import { ark } from "./ark";
import { deepseek } from "./deepseek";
import { glm } from "./glm";
import { opencodeGo } from "./opencode-go";

const presets = new Map<string, Preset>(
  [deepseek, glm, ark, ali, opencodeGo].map((preset) => [preset.name, preset])
);

export function getPreset(name: string): Preset | undefined {
  return presets.get(name);
}

export function listPresets(): string[] {
  return Array.from(presets.keys());
}
