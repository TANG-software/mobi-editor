import { PlaceholderScreen } from '../components/PlaceholderScreen';

export default function ExtensionsScreen() {
  return (
    <PlaceholderScreen
      title="Extensions"
      part="Part 5"
      icon="extension-puzzle-outline"
      subtitle="The thing that makes a code editor a platform: installable plugins that add languages, tools and panels."
      planned={[
        'Manifest format (JSON) declaring commands, languages, keybindings and UI slots',
        'Sandboxed JS runtime for extensions — no direct file or network access',
        'Extension API: register a language grammar, a command, a status item, a panel',
        'Marketplace screen with install, enable/disable, update and uninstall',
        'First-party extensions: Prettier-style formatter, linter runner, live preview',
      ]}
    />
  );
}
