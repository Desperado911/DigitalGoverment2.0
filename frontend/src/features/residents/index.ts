export { ResidentsScreen } from "./components/ResidentsScreen";
export { ResidentDetailScreen } from "./components/ResidentDetailScreen";
export { useResidentList, useTaskList } from "./hooks/useResidentQueries";
export { WeeklyDynamicsScreen } from "./components/WeeklyDynamicsScreen";
export { listResidents } from "./api/residents";
export { createResidentFunction, updateResidentFunction } from "./api/resident-functions";
export { residentFunctionSchema } from "./schemas";
export type { Resident, ResidentFunctionRecord } from "./schemas";
