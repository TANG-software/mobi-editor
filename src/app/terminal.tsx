import { PlaceholderScreen } from '../components/PlaceholderScreen';

export default function TerminalScreen() {
  return (
    <PlaceholderScreen
      title="Terminal"
      part="Part 3"
      icon="terminal-outline"
      subtitle="A real shell inside the app: run Python, Node, git and build tools without leaving your phone."
      planned={[
        'Embedded shell with a persistent session and scrollback',
        'Virtual key row: Ctrl, Esc, Tab, arrows, pipe and tilde',
        'Command history with search, plus a saved snippets library',
        'Run the open file with one tap (python main.py, node index.js)',
        'Output panel that streams stdout/stderr live and stays readable on a phone',
      ]}
    />
  );
}
