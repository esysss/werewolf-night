-- The app never signs anyone in to Supabase, so signed-in roles get no access at all.
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'ww\_%' loop
    execute format('revoke all on function %s from authenticated', f);
  end loop;
end $$;
