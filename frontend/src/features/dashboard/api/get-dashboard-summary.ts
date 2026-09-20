import { apiRequest } from "@/shared/api/client";
import {
  dashboardSummaryItemSchema,
  type DashboardSummaryItem,
} from "../schemas";

export async function getDashboardSummary(): Promise<DashboardSummaryItem[]> {
  const data = await apiRequest("/dashboard-summary/", {
    method: "GET",
  });
  return dashboardSummaryItemSchema.array().parse(data);
}
