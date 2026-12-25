import { useState } from 'react';

/**
 * Small input for distracting thoughts. Enter parks the note and clears the field.
 * The parent decides where the notes go (session notes or backlog).
 */
export default function ParkingLot({ onPark }: { onPark: (note: string) => void }) {
  const [value, setValue] = useState('');
  return (
    <div>
      <label className="text-xs text-neutral-500">Distracting thought? Park it here.</label>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && value.trim()) {
            onPark(value.trim());
            setValue('');
          }
        }}
        placeholder="Check emails..."
        className="mt-1 w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}