// Rebuilds what was on screen from a key log: characters appear on their key press, Backspace removes one.
export type KeyEvent = [timeMs: number, down: 0 | 1, key: string];

/** The text after each key press, in order: `snapshots[i]` is the text once press `i` has landed. */
export function typedSnapshots(events: KeyEvent[]): { times: number[]; text: string[] } {
  const times: number[] = [];
  const text: string[] = [];
  let current = '';
  for (const [time, down, key] of events) {
    if (down !== 1) continue;
    if (key === 'backspace') current = current.slice(0, -1);
    else if (key === 'space') current += ' ';
    else if (key === 'enter') current += '\n';
    else if (key.length === 1) current += key;
    times.push(time);
    text.push(current);
  }
  return { times, text };
}
