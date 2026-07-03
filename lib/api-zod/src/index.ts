// Re-export everything from the generated API module.
// Do NOT also export from ./generated/types — orval puts all Zod schemas in api.ts
// and the types/ directory only contains TypeScript interfaces; exporting both causes
// duplicate identifier errors for shared names (e.g. RemoveFromWishlistParams).
export * from "./generated/api";
