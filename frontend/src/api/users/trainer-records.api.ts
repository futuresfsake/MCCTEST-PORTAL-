import { apiFetch } from "../auth.api";

const configuredApiUrl = (
  import.meta.env.VITE_API_URL ?? "http://localhost:3000"
).replace(/\/$/, "");

const API_URL = configuredApiUrl.endsWith("/api")
  ? configuredApiUrl
  : `${configuredApiUrl}/api`;

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await apiFetch(`${API_URL}${path}`, { signal });
  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const message = Array.isArray(body?.message)
      ? body.message.join(", ")
      : body?.message;

    throw new Error(message ?? "Request failed");
  }

  return body as T;
}

export type TrainerRecordProgram = {
  programId: string;
  programName: string;
  programCode: string;
  eligibleTraineeCount: number;
  inactiveTraineeCount: number;
  batches: {
    batchId: string;
    batchName: string;
    startDate: string;
    endDate: string | null;
    status: "OPEN" | "ONGOING" | "CLOSED";
    eligibleTraineeCount: number;
    inactiveTraineeCount: number;
  }[];
};

export type TrainerRosterTrainee = {
  rowNumber: number;
  enrollmentId: string;
  traineeId: string;
  name: string;
  systemId: string | null;
  enrollmentStatus:
    | "PENDING"
    | "ENROLLED"
    | "WITHDRAWN"
    | "COMPLETED"
    | "DROPPED";
  contactNumber: string | null;
  hoursCompleted: number | null;
};

export type TrainerRosterResponse = {
  data: TrainerRosterTrainee[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type TrainerRosterQuery = {
  page?: number;
  search?: string;
  status?: string;
};

export const trainerRecordsApi = {
  getPrograms: () =>
    request<TrainerRecordProgram[]>("/trainer/records/programs"),

  getBatchRoster: (
    batchId: string,
    query: TrainerRosterQuery = {},
    signal?: AbortSignal,
  ) => {
    const params = new URLSearchParams();

    if (query.page) params.set("page", String(query.page));
    if (query.search) params.set("search", query.search);
    if (query.status) params.set("status", query.status);

    const queryString = params.toString();

    return request<TrainerRosterResponse>(
      `/trainer/records/batches/${encodeURIComponent(batchId)}/roster${queryString ? `?${queryString}` : ""}`,
      signal,
    );
  },

  downloadBatchRoster: async (
    batchId: string,
    includeInactive = false,
  ): Promise<Blob> => {
    const params = new URLSearchParams({
      includeInactive: String(includeInactive),
    });

    const response = await apiFetch(
      `${API_URL}/trainer/records/batches/${encodeURIComponent(batchId)}/roster.pdf?${params}`,
    );

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(body?.message ?? "Unable to export batch roster.");
    }

    return response.blob();
  },

  downloadProgramRoster: async (
    programId: string,
    includeInactive = false,
  ): Promise<Blob> => {
    const params = new URLSearchParams({
      includeInactive: String(includeInactive),
    });

    const response = await apiFetch(
      `${API_URL}/trainer/records/programs/${encodeURIComponent(programId)}/roster.pdf?${params}`,
    );

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(body?.message ?? "Unable to export program roster.");
    }

    return response.blob();
  },
};
