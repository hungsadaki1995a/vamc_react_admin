import FullscreenLoading from '@/components/common/loading/FullscreenLoading';
import { useLoadingStore } from '@/stores/loading-store';

/**
 * Global request feedback — the spinner is the only loading style. Writes and downloads block the screen with the
 * full-screen loading layout (against double submits); reads show it through the list / modal that loads them.
 */
export default function GlobalLoadingSpinner() {
  const blocking = useLoadingStore((s) => s.blocking > 0);

  return <FullscreenLoading spinning={blocking} />;
}
