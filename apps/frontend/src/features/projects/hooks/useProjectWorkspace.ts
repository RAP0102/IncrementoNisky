import { useQuery } from "@tanstack/react-query";
import { fetchProjectSummary } from "../api/workspace";

export function useProjectSummary(projectId: string | null) {
  return useQuery({
    queryKey: ["projects", projectId, "summary"],
    queryFn: () => fetchProjectSummary(projectId as string),
    enabled: Boolean(projectId),
  });
}
