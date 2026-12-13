# Aplicar la migración 27 (permisos de funciones)

Requisito: tener aplicadas `01`–`24`.

1. Supabase, **SQL Editor, New query**.
2. Pega **todo** `supabase/migrations/27_function_hardening.sql` y pulsa **Run**.
   (Idempotente; no toca datos ni políticas. `supabase/setup.sql` ya la incluye.)
3. Verifica (debe devolver `false` en las dos columnas de cada fila):

```sql
select p.proname,
       has_function_privilege('anon', p.oid, 'execute') as anon_puede
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and p.proname in ('join_class','leave_class','bump_ai_usage','new_class_code','handle_new_user',
                     'remove_student','regenerate_class_code','set_class_history','set_student_history')
 order by 1;
```

4. Prueba rápida en la app: crea una cuenta de prueba (el alta debe funcionar), únete a una clase con el
   código y abre el Coach. Si algo falla, avísame con el mensaje de error.

Qué cambia: los visitantes sin sesión ya no pueden llamar funciones que solo sirven con sesión.
Nada cambia para alumnos, docentes ni para ti. Para deshacerlo (no debería hacer falta):
`grant execute on function public.join_class(text) to anon;` y así con cada una.
