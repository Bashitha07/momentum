
/**
 * Shown when the timer is paused. Asks what is blocking the user and
 * calls onFix with a fix key and the option label.
 * Known fix keys: split, rest, perfectionism, brown.
 */
export default function FrictionModal({ onClose, onFix }: { onClose: () => void; onFix: (fix: string, option: string) => void }) {
  const options = [
    { label: 'Too big / unclear', fix: 'split', desc: 'Split into a 2-minute action' },
    { label: 'Tired / low energy', fix: 'rest', desc: 'Start a 5-min rest or swap task' },
    { label: 'Perfectionism / fear', fix: 'perfectionism', desc: 'Aim for messy first draft' },
    { label: 'Distracted', fix: 'brown', desc: 'Enable Brown Noise + shield' },
  ];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]">
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 max-w-md w-full border border-neutral-200 dark:border-neutral-800">
        <h3 className="font-semibold">What's blocking you right now?</h3>
        <div className="mt-4 grid gap-2">
          {options.map((o) => (
            <button
              key={o.label}
              onClick={() => onFix(o.fix, o.label)}
              className="text-left p-3 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <div className="font-medium text-sm">{o.label}</div>
              <div className="text-xs text-neutral-500">{o.desc}</div>
            </button>
          ))}
        </div>
        <div className="mt-4 text-xs text-neutral-500">
          {options.find((o) => o.label === 'Tired / low energy') && 'Tired: starts rest timer.'}
        </div>
        <button onClick={onClose} className="mt-4 text-sm text-neutral-500 w-full text-center">Resume</button>
      </div>
    </div>
  );
}