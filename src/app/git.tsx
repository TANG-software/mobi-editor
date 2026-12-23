import { PlaceholderScreen } from '../components/PlaceholderScreen';

export default function GitScreen() {
  return (
    <PlaceholderScreen
      title="Source Control"
      part="Part 4"
      icon="git-branch-outline"
      subtitle="Stage, commit, branch and push from your phone, against any Git remote."
      planned={[
        'Clone a repository into the workspace and keep credentials in the OS keychain',
        'Changed-files list with a side-by-side diff viewer',
        'Stage / unstage by hunk, commit with a message, amend',
        'Branch switcher, pull, push and a simple merge-conflict resolver',
        'GitHub and GitLab sign-in through OAuth, no personal tokens on disk',
      ]}
    />
  );
}
