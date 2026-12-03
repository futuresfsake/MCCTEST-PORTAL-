import ApprovalProgress from '../common/ApprovalProgress'
import type { WithdrawalDetail } from '../../types/withdrawal.type'
import {
  buildPipeline,
  type PipelineAudience,
} from './withdrawal-pipeline'

/**
 * The four stages of a withdrawal request, in order, with who acted and when.
 * `audience` only changes the wording of the "what happens next" line: the
 * trainee is told what to do, staff are told what is being waited for.
 */
export default function WithdrawalPipeline({
  detail,
  audience = 'trainee',
}: {
  detail: WithdrawalDetail
  audience?: PipelineAudience
}) {
  const stages = buildPipeline(detail, audience)
  return (
    <ApprovalProgress
      ariaLabel="Withdrawal approval progress"
      stages={stages.map((stage) => ({
        ...stage,
        notePrefix: stage.key === 'request' ? 'Reason:' : 'Reason given:',
      }))}
    />
  )
}
