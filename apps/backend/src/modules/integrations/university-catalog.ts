export interface UniversityCatalogEntry {
  name: string;
  domain: string;
}

export const ITLA_UNIVERSITY = {
  name: "ITLA",
  domain: "https://aulavirtual.itla.edu.do",
} as const;

export const UNIVERSITY_CATALOG: UniversityCatalogEntry[] = [
  ITLA_UNIVERSITY,
];

export function hostOf(rawDomain: string) {
  try {
    return new URL(rawDomain).host;
  } catch {
    return rawDomain.replace(/^https?:\/\//, "").split("/")[0] ?? rawDomain;
  }
}

export function universityNameFor(rawDomain: string): string | null {
  const host = hostOf(rawDomain);
  for (const entry of UNIVERSITY_CATALOG) {
    if (hostOf(entry.domain) === host) return entry.name;
  }
  return null;
}
