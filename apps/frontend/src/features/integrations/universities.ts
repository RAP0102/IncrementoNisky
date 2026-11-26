import type { IntegrationProvider } from "@/types/entities";

export interface UniversityCatalogEntry {
  slug: string;
  name: string;
  logoUrl?: string;
  domain: string;
  provider: IntegrationProvider;
  credentialsMode: "both";
  helpHint: string;
}

export const UNIVERSITY_CATALOG: UniversityCatalogEntry[] = [
  {
    slug: "itla",
    name: "ITLA",
    logoUrl: "/universities/itla.png",
    domain: "https://aulavirtual.itla.edu.do",
    provider: "MOODLE",
    credentialsMode: "both",
    helpHint: "Usuario y contraseña de ITLA, o pega tu token de Moodle (Preferencias › Claves de seguridad).",
  },
];
