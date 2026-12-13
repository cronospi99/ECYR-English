# Da World — copia del código dentro de ECYR English

Código original de Da World (antes github.com/cronospi99/Da-World, commit
c9bd445), copiado aquí para que ECYR English no dependa de otro repositorio.
Taxi Rush y los cambios de ECYR viven en `scripts/da-world-overlay/`.

Para reconstruir el juego que se sirve en `public/modules/da-world/`:

    node scripts/import-da-world.mjs

Edita aquí el código base; edita `scripts/da-world-overlay/` para lo propio de
ECYR (Taxi Rush, selector de modos, puente). No edites a mano
`public/modules/da-world/`.
