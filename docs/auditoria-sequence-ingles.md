# Auditoría del modo Sequence (The Tidal Lock)

Archivos en `/home/user/ECYR-English/src/features/conditionals/modes/sequence/`. Revisé cada plantilla con cada maniobra y señal, y cotejé las reglas con `machine.ts`, `session.ts` y `cases.ts`. Solo lectura: no ejecuté pruebas. Lo que no aparece está bien.

## 1. Formas rotas que un nativo puede aceptar

**1. `until-for-by` (las 30 tarjetas) · BLOQUEA.** «We’ll have closed the gate until the tide turns» es aceptable: «until» mide cuánto dura el resultado, como en «We’ve closed the road until Monday». Lo mismo vale para «opened» y «hooked». Con «filled up», «warmed up» y «pumped out» también cabe leerlo como «hasta ese punto». Hay que quitar la forma, no retocarla. Sustituto siempre incorrecto y típico de hispanohablantes: «By the tide turns, we’ll have…».
```ts
// session.ts: en el tipo Slip, 'until-for-by' pasa a 'missing-time'; en slipsOf:
if (say === 'by-the-time') { out.push('missing-time'); if (!SAME_PARTICIPLE.includes(step)) out.push('participle'); }
// text.ts, breakIt:
case 'missing-time':
  return { ...out, word: 'by', why: [`"By" needs "the time" here: "by the time ${p.clause}".`, `Aquí "by" necesita "the time": "by the time ${p.clause}".`] };
```
También hay que cambiar la línea 115 de `scripts/test-conditionals-sequence.mjs` y el comentario de `session.ts` l. 28.

**2. `participle` con «open» (`open-outer`, `open-inner`, `open-vent`) · BLOQUEA.** «Open» también es adjetivo, y «have open + objeto» existe («we’ll have open three lanes»). Con «the outer gate» es raro, pero no es un error seguro.
```ts
/** Base form and participle are the same word, or the base form is also an adjective ("have the gate open"). */
const SAME_PARTICIPLE: readonly StepId[] = ['set-net', 'open-outer', 'open-inner', 'open-vent'];
```
Con «close, release, hook, pump, fill up, warm up» la forma rota es inequívoca: se queda.

**Las demás se quedan:**
- **«after to close», «before to release»:** siempre incorrectas.
- **«when the bell ring»:** el subjuntivo temporal es arcaico («ere the sun set»). Hoy es un error.
- **«before we will release…»:** solo se admite con el sentido de «estar dispuestos a», y aquí no encaja.
- **«as soon we…», «by the bell rings»:** siempre incorrectas.

**3. `with-to`, explicación · conviene.** «Say who does it» da a entender que «before releasing» está mal.
```ts
case 'with-to': {
  const g = gerundPhrase(manoeuvre(caseId, of as StepId));
  return { ...out, clause: p.clause.replace(/^we /, 'to '), why: [`No "to" after "${p.word}": "${p.word} ${p.clause}" or "${p.word} ${g}".`, `Después de "${p.word}" no va "to": "${p.word} ${p.clause}" o "${p.word} ${g}".`] };
}
```

## 2. Lo que dice la oración frente a lo que hace la máquina

**4. `until` en orden «front» · conviene.** «Until the bell rings, we’ll let the water in» se entiende como «desde ahora hasta la campana». La máquina no promete cuándo empieza. En orden «back» esa lectura desaparece.
```ts
// text.ts, en sequenceLine y brokenLine:
const shown: Order = readSentence(line).say === 'until' ? 'back' : order;   // y usar `shown` en write(...) y en el fix
```
`scripts/check-conditionals-sequence-text.mjs` (l. 35) marcará repetidas esas líneas: `ok(!seen.has(l.en) || seen.get(l.en) === s.id, …)`.

**5. `open-vent` × `valve` · BLOQUEA (absurdas).** «By the time the valve spring gives out, we’ll have opened the air valve» es una tautología. «After the valve spring gives out, we’ll open the air valve» es imposible.
```ts
// cases.ts, sentencesOf, primera línea dentro de `for (const of of c.signals)`:
if (of === 'valve' && step === 'open-vent') continue;
```

**6. `reasonLine`, `until` sin decir (story.ts l. 169) · BLOQUEA.** «It didn’t stop in time» puede ser falso: sin esa oración, la máquina también puede parar demasiado pronto.
```ts
L('You never said exactly when to stop letting the water in.', 'No dijiste exactamente cuándo había que dejar de meter agua.')
```

**7. `NOTEBOOK.when.contrast` y `NOTEBOOK['as-soon-as'].contrast` · conviene.** «“When” doesn’t promise “at once”» es discutible: con «when the bell rings» se espera actuar pronto.
```ts
// when
contrast: L('“When” names the moment. To say “with no delay at all”, use “as soon as”.', '«When» nombra el momento. Para decir «sin ninguna demora», se usa «as soon as».'),
// as-soon-as
contrast: L('“After” leaves time to wait. “As soon as” leaves none.', '«After» deja tiempo para esperar. «As soon as», ninguno.'),
```

**Sobre tus ejemplos:**
- **«When»:** en los casos que lo usan, las dos lecturas dan el mismo resultado. Es justo.
- **«Let the water in until the needle…» como parar ahí:** en un plan se entiende exactamente así.
- **«By the time» con una señal que no llega:** el inglés da por hecho que llegará, y en los casos actuales llega si el plan funciona.
- **«After we fill…»:** se entiende «cuando esté llena», igual que la máquina. Excluir «after we let the water in» es acertado.

## 3. Naturalidad y nivel

**8. «the cabin» repetido (4 pares `heat`/`hook`) · BLOQUEA.** «After we hook the cabin, we’ll warm up the cabin» suena a dos cabinas distintas.
```ts
// text.ts: aplicar a la oración ya escrita, en sequenceLine y brokenLine (en, es y fix)
const again = (s: string, noun: string, swap: readonly (readonly [string, string])[]) => {
  const at = s.toLowerCase().indexOf(noun);
  if (at < 0) return s;
  const cut = at + noun.length;
  return s.slice(0, cut) + swap.reduce((r, [a, b]) => r.replace(a, b), s.slice(cut));
};
const tidyEn = (s: string) => again(s, 'the cabin', [['warm up the cabin', 'warm it up'], ['hook the cabin', 'hook it']]);
const tidyEs = (s: string) => again(s, 'la cabina', [['calentaremos la cabina', 'la calentaremos'], ['engancharemos la cabina', 'la engancharemos'], ['calentar la cabina', 'calentarla'], ['enganchar la cabina', 'engancharla']]);
```
Resultado: «After we hook the cabin, we’ll warm it up» / «Después de enganchar la cabina, la calentaremos». Requiere el punto 20.

**9. Señal `valve` · conviene.** «The valve spring gives out» es B2–C1 y oscurece la idea. No usar «shuts»: su forma rota, «after the air valve shut», es un pasado correcto.
```ts
valve: { subject: 'the air valve', verb: 'closes', bare: 'close', rest: '', esSub: 'se cierre la válvula de aire', esName: 'la válvula de aire' },
// story.ts
'valve-five': L('It stays open for five beats. Then it closes by itself and never opens again.', 'Se queda abierta cinco pulsos. Luego se cierra sola y no vuelve a abrirse.'),
// SIGNAL_LABELS
valve: L('air valve', 'válvula de aire'),
```

**«Let the water in» y «fill the chamber»:** se distinguen bien (una sigue abierta; la otra tiene final propio) y nunca coinciden en un caso.

## 4. Historias, datos, accidentes y pistas

**10. `one-breath`: faltan datos · BLOQUEA.** Se intuye que hay que calentar antes, pero no se puede razonar del todo. Faltan tres hechos:
- **Salida:** los buzos salen en cuanto se abre la compuerta interior.
- **Duración:** sacar el agua lleva 4 pulsos y calentar 3. Sin eso, nadie sabe que una tarea detrás de otra no cabe en 5.
- **Burbujas:** abrir la válvula con la compuerta exterior abierta provoca un accidente, y no se avisa.
```ts
story: L('Two divers are coming home in a cold diving cabin. They step out as soon as the inner gate opens, and they must be warm by then.', 'Dos buzos vuelven en una cabina fría. Saldrán en cuanto se abra la compuerta interior, y para entonces tienen que haber entrado en calor.'),
'valve-once': L('The air valve opens only once. If the outer gate is open, the sea gets into the air pipe.', 'La válvula de aire solo se abre una vez. Si la compuerta exterior está abierta, el mar entra en el tubo de aire.'),
'stove-air': L('The heater needs the air valve open, and it takes three beats to warm the cabin.', 'La estufa necesita la válvula de aire abierta y tarda tres pulsos en calentar la cabina.'),
'pump-stops': L('The pump empties the chamber in four beats, and then it stops by itself.', 'La bomba vacía la cámara en cuatro pulsos y luego para sola.'),
```

**11. `ventFill` y `ventShut` (l. 36-37) · conviene.** «While we fill» no lleva objeto, y «sea gate» es otro nombre para «outer gate».
```ts
const ventFill = L('The water pushes the air out, so the air valve must stay open while the water is coming in.', 'El agua empuja el aire hacia fuera: la válvula debe seguir abierta mientras entra agua.');
const ventShut = L('The air valve must be closed before the outer gate opens.', 'La válvula de aire debe estar cerrada antes de que se abra la compuerta exterior.');
```

**12. «Let go» frente a «release» · conviene.** El dato y la tarea deben usar la misma palabra.
```ts
hangs: L('The sub hangs on chains. It needs water under it before we release it.', 'El submarino cuelga de cadenas. Necesita agua debajo antes de soltarlo.'),
// LOCK_RULES, tercera
L('Anything we release needs water under it.', 'Todo lo que soltemos necesita agua debajo.'),
```

**13. `homecoming` · `hole` · conviene.** No dice que «hook» es engancharlo a las cadenas.
```ts
hole: L('The sub can’t float. If it isn’t hooked to the chains, it falls when the water goes.', 'El submarino no flota. Si no está enganchado a las cadenas, cae cuando se va el agua.'),
```

**14. `silent` · historia · conviene.** «Seal» también es «foca».
```ts
story: L('The sub must leave tonight, but the bell is broken and the chamber has a leak.', 'El submarino tiene que salir esta noche, pero la campana está rota y la cámara tiene una fuga.'),
```

**15. `faultLine` · `drop` y `snap` · conviene.** El accidente «drop» también ocurre con algo de agua. En «snap», «they» es ambiguo.
```ts
drop: L(`Thud! Without enough water under ${it}, ${load.en} landed hard. Nobody is hurt and nothing is broken.`, `¡Pum! Sin suficiente agua debajo, ${load.es} ${load.many ? 'cayeron' : 'cayó'} de golpe. Nadie se hizo daño y no se rompió nada.`),
snap: L('Twang! The crates pulled upwards until the ropes snapped.', '¡Tras! Las cajas tiraron hacia arriba hasta que se rompieron las cuerdas.'),
```

**16. `reasonLine` · `said`, `silence` y `clash` · conviene.** Un plan no «keeps» una oración, y una campana rota no «avisa».
```ts
// silence, español
`Dijiste ${q.es} Pero aquí ${r.signal === 'bell' ? 'la campana nunca suena' : `${i.esName} nunca avisa`}.`
// said
L(`You said ${q.en} No safe plan can include that sentence.`, `Dijiste ${q.es} Ningún plan seguro puede incluir esa oración.`)
L(`You said ${q.en} No safe plan can include all of these.`, `Dijiste ${q.es} Ningún plan seguro puede incluirlas todas.`)
// clash: añadir antes del return final
if (one) return L(`This can never happen: ${q.en}`, `Esto no puede pasar nunca: ${q.es}`);
```

**17. Pistas (l. 201, 203) · conviene.** No delatan la respuesta: nombran la tarea y el tipo de duda, no la oración. Solo suenan raras dos:
```ts
signal: L('Which instrument should we watch before we do it?', '¿Qué instrumento hay que mirar antes de hacerlo?'),
deadline: L('When would it be too late?', '¿Cuándo sería demasiado tarde?'),
```

**18. Estado inicial · conviene.** En `crates`, `silent` y `high-water` la compuerta interior empieza abierta (y en los dos últimos, también la válvula), pero ningún dato lo dice. En `one-breath` falta que la exterior está abierta. Si la escena no lo deja claro, añadir al final de la historia:
- `crates`: `The inner gate is still open.` / `La compuerta interior sigue abierta.`
- `silent` y `high-water`: `The inner gate and the air valve are open.` / `La compuerta interior y la válvula de aire están abiertas.`
- `one-breath`: `The outer gate is still open.` / `La compuerta exterior sigue abierta.`

**19. «Tide» con dos sentidos · conviene.** En `high-water` la marea es un instrumento y también la moneda. Solo en este modo:
```ts
choose: L('Choose a sentence for your plan. It costs one turn.', 'Elige una oración para tu plan. Cuesta un turno.'),
tides: L('Turns', 'Turnos'),
'stars-2': L('A good plan, with a few extra turns.', 'Un buen plan, con algunos turnos de más.'),
```

## 5. Español de ayuda

**20. «Antes de que soltemos…, abriremos» · BLOQUEA.** Es calco: con el mismo sujeto va infinitivo. «En cuanto abramos…» y «Para cuando suene…» ya son naturales.
```ts
// text.ts, en pieces():
const same = other !== null && (say === 'before' || say === 'after');
// en el return:
esWord: same ? (say === 'before' ? 'antes de' : 'después de') : word.es,
esClause: other ? `${same ? other.es.inf : other.es.sub} ${other.es.rest}` : INSTRUMENTS[of as SignalId].esSub,
```
Resultado: «Antes de soltar el submarino, abriremos la compuerta exterior.»

**21. Género y naturalidad · conviene**
- l. 49: `«¿Todo listo? El mar espera».`
- l. 62: `«¡Por fin en casa!».`
- l. 116: `«Sin frío y sin una gota de agua. ¡Bien hecho!».`
- l. 137: `'¡Plaf! El agua llegó a la calle. ¡A secar el suelo!'` («fregonas» solo se usa en España).

## Veredicto

**Apto con cambios.** Bloquean siete puntos: 1, 2, 5, 6, 8, 10 y 20. El más grave es el 1, que castigaría inglés correcto en 30 tarjetas. Las oraciones correctas son gramaticales, y la semántica de los conectores es justa salvo el matiz del punto 4. Al aplicar los cambios hay que volver a pasar `scripts/test-conditionals-sequence.mjs` y `scripts/check-conditionals-sequence-text.mjs`, y regenerar la tabla.

