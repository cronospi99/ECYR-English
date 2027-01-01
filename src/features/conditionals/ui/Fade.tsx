/* Black between one place and the next. Never takes the focus; says aloud where
   we are going; shows a small brass wheel only if the wait is long. */
import { t } from '@/lib/gameLang';

export default function Fade({ closed, instant, message }: { closed: boolean; instant?: boolean; message: string }) {
  return (
    <>
      <div className={`cnd-curtain${closed ? ' closed' : ''}${instant ? ' instant' : ''}`} aria-hidden>
        {closed && <span className="cnd-wait"><i />{t('Loading', 'Cargando')}</span>}
      </div>
      <p className="cnd-sr" aria-live="polite">{message}</p>
    </>
  );
}
