// Barrel: the demo domain is split by concern under src/lib/domain/.
// Every export here preserves the previous "@/lib/domain" import surface.
export * from "./types";
export {
  analytics,
  computeMedian,
  candidateComparison,
  scenarioAnalytics,
} from "./analytics";
export * from "./domain/state";
export * from "./domain/audit";
export * from "./domain/notifications";
export * from "./domain/offers";
export * from "./domain/orgs";
export * from "./domain/consent";
export * from "./domain/cases";
export * from "./domain/verify";
export * from "./domain/view";
