/* Closer, further and back to the view of the game: the same as the wheel, two fingers and the keys + - 0. */
import { t } from '@/lib/gameLang';
import { STEP, type MapHands } from './mapView';

export default function MapButtons({ hands, moved, className = 'cnd-map-view' }: { hands: () => MapHands | null | undefined; moved: boolean; className?: string }) {
  return (
    <div className={className} data-no-map role="group" aria-label={t('Map view', 'Vista del mapa')}>
      <button type="button" data-testid="view-in" aria-label={t('Zoom in', 'Acercar')} title={t('Zoom in', 'Acercar')} onClick={() => hands()?.zoomAt(STEP)}><svg viewBox="0 0 24 24" aria-hidden><path d="M12 5v14M5 12h14" /></svg></button>
      <button type="button" data-testid="view-out" aria-label={t('Zoom out', 'Alejar')} title={t('Zoom out', 'Alejar')} onClick={() => hands()?.zoomAt(1 / STEP)}><svg viewBox="0 0 24 24" aria-hidden><path d="M5 12h14" /></svg></button>
      {moved && <button type="button" data-testid="view-home" aria-label={t('Back to the usual view', 'Volver a la vista normal')} title={t('Back to the usual view', 'Volver a la vista normal')} onClick={() => hands()?.release()}><svg viewBox="0 0 24 24" aria-hidden><path d="M5 12a7 7 0 1 0 2.400-5.300M7 3v4.200h4.200" /></svg></button>}
    </div>
  );
}
