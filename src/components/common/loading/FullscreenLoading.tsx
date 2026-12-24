import LoadingSpinner from './LoadingSpinner';

export interface FullscreenLoadingProps {
  /** Shown while true (default: shown as long as it is rendered, e.g. a Suspense fallback). */
  spinning?: boolean;
  /** Wait before showing, so a fast load never flashes the screen (ms). */
  delay?: number;
}

/**
 * The app's one loading layout: a grey mask over the whole viewport (above header and menu) with the 48px spinner
 * in its centre. Used for session restore, page (code) loading, list loading and blocking requests.
 */
export default function FullscreenLoading({
  spinning = true,
  delay = 300,
}: FullscreenLoadingProps) {
  return <LoadingSpinner spinning={spinning} delay={delay} fullscreen className="z-[9999]!" />;
}
