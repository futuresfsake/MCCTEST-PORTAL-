import { request, requestFile } from './trainer-api'
import type { Attempt, GradeBatch, GradeMatrix, ResultInput } from '../../types/grades.type'

export const gradesApi = {
  batches: () => request<{ data: GradeBatch[] }>('/grades/batches'),
  matrix: (batchId: string) => request<GradeMatrix>(`/grades/batches/${batchId}/matrix`),
  trainee: (batchId: string, enrollmentId: string) =>
    request<{ attempts: Attempt[] }>(`/grades/batches/${batchId}/trainees/${enrollmentId}`),
  exportCsv: (batchId: string) => requestFile(`/grades/batches/${batchId}/export`),
  save: (batchId: string, results: ResultInput[]) =>
    request<GradeMatrix & { saved: number }>(`/grades/batches/${batchId}/results`, 'PUT', { results }),
}
