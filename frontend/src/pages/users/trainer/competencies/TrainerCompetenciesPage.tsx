import TrainingPage from '../shared/TrainingPage'
import SetupTab from './components/SetupTab'

/** The competencies and learning outcomes of the trainer's programs. */
export default function TrainerCompetenciesPage() {
  return (
    <TrainingPage title="Competencies" description="Set up the competencies and learning outcomes that each of your programs assesses.">
      {({ params, update, showToast }) => (
        <SetupTab programId={params.get('program') ?? ''} onProgramChange={(id) => update({ program: id })} onToast={showToast} />
      )}
    </TrainingPage>
  )
}
