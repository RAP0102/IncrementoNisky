import { api } from "@/lib/api";
import type { ApiResponse } from "@/types/api.types";
import type { ProjectSummary } from "@/types/entities";

export async function fetchProjectSummary(projectId: string) {
  const { data } = await api.get<ApiResponse<ProjectSummary>>(`/projects/${projectId}/summary`);
  return data.data as ProjectSummary;
}
