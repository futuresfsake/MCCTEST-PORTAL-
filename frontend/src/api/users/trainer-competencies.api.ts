import { request } from './trainer-api'
import type {
  CompetencyCategory,
  ProgramImpact,
  ProgramStructure,
  SetupHistory,
  SetupProgram,
} from '../../types/competency.type'

export interface CompetencyInput {
  category: CompetencyCategory
  code: string
  title: string
  sourceReference: string | null
}

export interface OutcomeInput {
  number: number
  description: string
}

type Kind = 'competencies' | 'outcomes'

// The trainer is resolved from the session on the server.
export const competencySetupApi = {
  programs: () => request<{ data: SetupProgram[] }>('/competencies/programs'),
  structure: (programId: string) => request<ProgramStructure>(`/competencies/programs/${programId}`),
  impact: (programId: string) => request<ProgramImpact>(`/competencies/programs/${programId}/impact`),
  history: (programId: string, page: number) =>
    request<SetupHistory>(`/competencies/programs/${programId}/history?page=${page}`),
  reorder: (programId: string, competencies: { competencyId: string; outcomeIds: string[] }[]) =>
    request<ProgramStructure>(`/competencies/programs/${programId}/order`, 'PUT', { competencies }),
  createCompetency: (programId: string, input: CompetencyInput) =>
    request<ProgramStructure>(`/competencies/programs/${programId}/competencies`, 'POST', input),
  updateCompetency: (id: string, input: CompetencyInput & { expectedUpdatedAt: string }) =>
    request<ProgramStructure>(`/competencies/competencies/${id}`, 'PATCH', input),
  createOutcome: (competencyId: string, input: OutcomeInput) =>
    request<ProgramStructure>(`/competencies/competencies/${competencyId}/outcomes`, 'POST', input),
  updateOutcome: (id: string, input: OutcomeInput & { expectedUpdatedAt: string }) =>
    request<ProgramStructure>(`/competencies/outcomes/${id}`, 'PATCH', input),
  setActive: (kind: Kind, id: string, active: boolean) =>
    request<ProgramStructure>(`/competencies/${kind}/${id}/${active ? 'reactivate' : 'retire'}`, 'POST'),
  remove: (kind: Kind, id: string) => request<ProgramStructure>(`/competencies/${kind}/${id}`, 'DELETE'),
}
