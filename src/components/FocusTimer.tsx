
/**
 * Read-only timer display: mode name, MM:SS and a status line.
 * The countdown logic lives in FocusWorkspace.
 */
export default function FocusTimer({ secondsLeft, running, mode }: { secondsLeft: number; running: boolean; mode: string }) {
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  return (
    <div className="text-center">
      <div className="text-xs text-neutral-500 mb-2">{mode}</div>
      <div className="text-7xl font-mono tabular-nums">{mm}:{ss}</div>
      <div className="text-xs text-neutral-500 mt-2">{running ? 'Focusing...' : 'Ready'}</div>
    </div>
  );
}