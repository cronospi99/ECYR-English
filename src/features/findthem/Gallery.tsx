import { useMemo, type CSSProperties } from 'react';
import { Character } from './Character';
import {
  mulberry32, normalizeTraits, randomTraits, TRAIT_VALUES, VOCAB,
  type Traits,
} from './traits';

/** Personaje neutro sobre el que se varía un solo rasgo. */
const BASE: Traits = {
  gender: 'male', age: 'adult', height: 'average', build: 'medium', skin: 'light',
  hairStyle: 'short', hairColor: 'brown', facialHair: 'none', beardColor: null,
  glasses: 'none', hat: 'none', hatColor: null, top: 'tshirt', topColor: 'blue', topPattern: 'plain',
  bottoms: 'jeans', bottomsColor: 'navy', shoes: 'sneakers', accessories: [], accessoryColor: 'red',
  accessoryPattern: 'plain', freckles: false, scar: false, tattoo: false, earrings: false, watch: false,
};

interface Cell { label: string; traits: Traits }
interface Row { key: string; cells: Cell[] }

function wordOf(key: string, value: string): string {
  const table = (VOCAB as unknown as Record<string, Record<string, { word: string }>>)[key];
  return table?.[value]?.word ?? value;
}

function buildMatrix(): Row[] {
  const rows: Row[] = [];
  const add = (key: string, values: readonly string[], make: (v: string) => Partial<Traits>) => {
    rows.push({
      key,
      cells: values.map((v) => ({
        label: wordOf(key, v),
        traits: normalizeTraits({ ...BASE, ...make(v) }),
      })),
    });
  };
  const T = TRAIT_VALUES;
  add('gender', T.gender, (v) => ({ gender: v as Traits['gender'], earrings: v === 'female' }));
  add('age', T.age, (v) => ({ age: v as Traits['age'], hairColor: v === 'senior' ? 'grey' : 'brown', height: v === 'child' ? 'short' : 'average' }));
  add('height', T.height, (v) => ({ height: v as Traits['height'] }));
  add('build', T.build, (v) => ({ build: v as Traits['build'] }));
  add('skin', T.skin, (v) => ({ skin: v as Traits['skin'] }));
  add('hairStyle', T.hairStyle, (v) => ({ hairStyle: v as Traits['hairStyle'], hairColor: 'brown' }));
  add('hairStyle (red, female)', T.hairStyle.filter((v) => v !== 'bald' && v !== 'receding'), (v) => ({ gender: 'female', hairStyle: v as Traits['hairStyle'], hairColor: 'red', topColor: 'green' }));
  add('hairColor', T.hairColor, (v) => ({ hairColor: v as Traits['hairColor'], hairStyle: 'wavy' }));
  add('facialHair', T.facialHair, (v) => ({ facialHair: v as Traits['facialHair'], beardColor: 'brown' }));
  add('glasses', T.glasses, (v) => ({ glasses: v as Traits['glasses'] }));
  add('hat', T.hat, (v) => ({ hat: v as Traits['hat'], hatColor: 'red' }));
  add('hat (yellow, long hair)', T.hat, (v) => ({ hat: v as Traits['hat'], hatColor: 'yellow', hairStyle: 'long', gender: 'female' }));
  add('top', T.top, (v) => ({ top: v as Traits['top'], gender: v === 'dress' ? 'female' : 'male', topColor: 'orange' }));
  add('topColor', T.topColor, (v) => ({ topColor: v as Traits['topColor'] }));
  add('topPattern', T.topPattern, (v) => ({ topPattern: v as Traits['topPattern'], topColor: 'blue' }));
  add('topPattern (yellow)', T.topPattern, (v) => ({ topPattern: v as Traits['topPattern'], topColor: 'yellow', top: 'shirt' }));
  add('topPattern (dress)', T.topPattern, (v) => ({ topPattern: v as Traits['topPattern'], topColor: 'pink', top: 'dress', gender: 'female' }));
  add('bottoms', T.bottoms.filter((v) => v !== 'none'), (v) => ({ bottoms: v as Traits['bottoms'], gender: v === 'skirt' ? 'female' : 'male' }));
  add('bottomsColor', T.bottomsColor, (v) => ({ bottomsColor: v as Traits['bottomsColor'], bottoms: 'trousers' }));
  add('shoes', T.shoes, (v) => ({ shoes: v as Traits['shoes'] }));
  add('accessories', T.accessories, (v) => ({ accessories: [v as Traits['accessories'][number]], accessoryPattern: v === 'scarf' ? 'stripes' : 'plain' }));
  add('flags', T.flags, (v) => ({ [v]: true }) as unknown as Partial<Traits>);
  return rows;
}

const wrap: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 8 };
const card: CSSProperties = { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, fontSize: 14 };
const heading: CSSProperties ={ margin: '24px 0 8px', fontSize: 20, fontWeight: 700 };

export default function Gallery() {
  const chars = useMemo(() => {
    const rng = mulberry32(2024);
    return Array.from({ length: 60 }, () => randomTraits(rng));
  }, []);
  const matrix = useMemo(buildMatrix, []);

  return (
    <div style={{ padding: 16, background: '#fff', color: '#3b2a20' }}>
      <h1 id="ft-gallery" style={{ fontSize: 24, fontWeight: 800 }}>Find Them! — character gallery</h1>
      <div style={wrap} data-testid="random">
        {chars.map((t, i) => (
          <Character key={i} id={`g${i}`} traits={t} height={190} />
        ))}
      </div>
      <h2 style={heading}>Small size (90 px tall)</h2>
      <div style={{ ...wrap, gap: 4 }} data-testid="small">
        {chars.slice(0, 40).map((t, i) => (
          <Character key={i} id={`s${i}`} traits={t} height={90} />
        ))}
      </div>
      <h2 style={heading}>Trait matrix</h2>
      <div data-testid="matrix">
        {matrix.map((row, ri) => (
          <section key={ri}>
            <h3 style={{ margin: '12px 0 4px', fontSize: 16, fontWeight: 700 }}>{row.key}</h3>
            <div style={wrap}>
              {row.cells.map((c, ci) => (
                <figure key={ci} style={{ ...card, margin: 0, width: 96 }}>
                  <Character id={`m${ri}-${ci}`} traits={c.traits} height={150} />
                  <figcaption style={{ textAlign: 'center' }}>{c.label}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
