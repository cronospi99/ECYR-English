/* The board of the notebook: what each question can still be, going only by what is written. */
import { t } from '@/lib/gameLang';
import { rules, notebook, type Session } from '../session';
import { caseText } from '../sentences';

export default function Grid({ s }: { s: Session }) {
  const vars = caseText(s.caseId).vars, open = notebook(s).options, domains = rules(s).def.vars;
  return (
    <dl className={`ded-grid${Object.keys(vars).length > 3 ? ' many' : ''}`} data-testid="grid">
      {Object.entries(vars).map(([id, v]) => (
        <div key={id}>
          <dt>{t(v.name.en, v.name.es)}</dt>
          <dd>
            {domains[id].map((x) => {
              const left = open[id] ?? [], is = !left.includes(x) ? 'out' : left.length === 1 ? 'only' : 'open', w = v.values[x];
              return (
                <span key={String(x)} className={is}>
                  {is === 'only' && <b aria-hidden>✓</b>}{is === 'out' ? <s>{t(w.en, w.es)}</s> : t(w.en, w.es)}
                  <i className="cnd-sr">{is === 'out' ? t(' (not possible)', ' (imposible)') : is === 'only' ? t(' (sure)', ' (seguro)') : t(' (possible)', ' (posible)')}</i>
                </span>
              );
            })}
          </dd>
        </div>
      ))}
    </dl>
  );
}
