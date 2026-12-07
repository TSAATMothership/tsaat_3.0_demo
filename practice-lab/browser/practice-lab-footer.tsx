import { usePersona } from '@/components/persona-provider';
import { navigateDocument } from './navigation';
import { resetPracticeSettings } from './store';

export function PracticeLabFooter() {
  const { selectPersona } = usePersona();

  async function resetLab() {
    await resetPracticeSettings();
    selectPersona(null);
    // Recreate the entire workspace in this tab. File-launched labs can keep
    // running after the guide that created their Blob URL has closed.
    navigateDocument('/', true);
  }

  return (
    <section className="practice-lab-footer" data-practice-lab-footer="" aria-labelledby="practice-lab-heading">
      <h2 id="practice-lab-heading">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 3h6m-5 0v6l-6 10a1.4 1.4 0 0 0 1.2 2h13.6a1.4 1.4 0 0 0 1.2-2L14 9V3M7 15h10" />
        </svg>
        Practice lab
      </h2>
      <button type="button" onClick={resetLab} title="Restore default settings and return to the empty workspace">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 5v5h5M3.5 10a8.5 8.5 0 1 1 1.6 7.5" />
        </svg>
        Reset lab
      </button>
    </section>
  );
}
