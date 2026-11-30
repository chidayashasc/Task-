export type Priority = "High" | "Medium" | "Low";

export interface WorkHeader {
  id: string;
  name: string;
  description: string;
  createdAt: number;
}

export interface WorkItem {
  id: string;
  title: string;
  headerId: string;
  priority: Priority;
  dueHint: string;
  note: string;
  completed: boolean;
  createdAt: number;
  updatedAt: number;
}

export type ViewMode = "grouped" | "columns" | "table";
export type FilterScope = "pending" | "completed" | string; // string is a headerId

export interface ClassifiedItemPayload {
  title: string;
  headerName: string;
  isNewHeader: boolean;
  newHeaderDescription: string;
  priority: Priority;
  dueHint: string;
  note: string;
}

export interface ClassifyResponse {
  items: ClassifiedItemPayload[];
}

export interface ReclassifyAssignment {
  id: string;
  headerName: string;
  isNewHeader: boolean;
  newHeaderDescription: string;
}

export interface ReclassifyResponse {
  assignments: ReclassifyAssignment[];
}
