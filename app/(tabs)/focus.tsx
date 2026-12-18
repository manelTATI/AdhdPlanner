import { ForestScreen } from '@/components/ui/ForestScreen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';

// Timer + growing plant are built in the next step.
export default function FocusScreen() {
  return (
    <ForestScreen>
      <ScreenHeader eyebrow="Coming next" title="Focus" subtitle="One task, one timer, one little plant." />
    </ForestScreen>
  );
}
