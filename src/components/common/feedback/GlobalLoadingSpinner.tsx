import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import { useLoadingStore } from '@/stores/loading-store';

/** Overlay delay: a write that answers fast never flashes the screen. */
const OVERLAY_DELAY_MS = 300;

/**
 * Global request feedback — the spinner is the only loading style. Writes and downloads block the screen with the
 * full-screen spinner (against double submits); reads show the spinner of the table / modal that is loading.
 */
export default function GlobalLoadingSpinner() {
  const blocking = useLoadingStore((s) => s.blocking > 0);

  return <LoadingSpinner spinning={blocking} delay={OVERLAY_DELAY_MS} fullscreen size="large" className="z-[9999]!" />;
}
