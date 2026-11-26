import type { IntegrationStrategy, StandardIntegrationProvider } from "./types";
import { moodleStrategy } from "./moodle.strategy";

export const STRATEGIES: Record<StandardIntegrationProvider, IntegrationStrategy> = {
  MOODLE: moodleStrategy,
};

export function getStrategy(providerValue: string): IntegrationStrategy {
  const strategy = STRATEGIES[providerValue as StandardIntegrationProvider];
  if (!strategy) throw new Error(`Proveedor desconocido: ${providerValue}`);
  return strategy;
}
