import TrainingPage from '../shared/TrainingPage'
import GradingTab from './components/GradingTab'

/** The grading of the trainer's batches. */
export default function TrainerGradesPage() {
  return (
    <TrainingPage title="Grading" description="Mark every trainee of your batch Competent or Not Yet Competent, one learning outcome at a time.">
      {({ params, update, showToast }) => (
        <GradingTab batchId={params.get('batch') ?? ''} search={params.get('q') ?? ''} onChange={update} onToast={showToast} />
      )}
    </TrainingPage>
  )
}
