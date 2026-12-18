import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { School } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { ButtonLink } from '@/components/ui/Button';
import { PageLoader } from '@/components/ui/Misc';
import { useClass } from './useClass';

const ThreadApp = lazy(() => import('./thread/ThreadApp'));
const ClassicThread = lazy(() => import('./thread/ClassicThread'));
const CentralApp = lazy(() => import('./thread/central/CentralApp'));

/**
 * Hilo de la clase (solo docentes). Por defecto, la clase mezclada con tema central
 * (docs/hilo-central.md): cada estudiante con su tema y su nivel, todos en la misma historia.
 * `?modo=ppp` abre el plan por etapas v2 (docs/hilo-clase-v2.md) y `?v=1` el modo clásico.
 */
export default function LessonThreadPage() {
  const { isTeacher } = useClass();
  const [sp] = useSearchParams();
  if (!isTeacher)
    return (
      <Page title="Hilo de la clase">
        <Card className="mx-auto max-w-md p-6 text-center">
          <School size={40} className="text-ink-orange mx-auto" />
          <h2 className="text-title-3 mt-3">Solo para docentes</h2>
          <ButtonLink to="/profile" className="mt-4">
            Ir a mi perfil
          </ButtonLink>
        </Card>
      </Page>
    );
  return <Suspense fallback={<PageLoader />}>{sp.get('v') === '1' ? <ClassicThread /> : sp.get('modo') === 'ppp' ? <ThreadApp /> : <CentralApp />}</Suspense>;
}
