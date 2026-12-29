-- Ansiktsbilder av personene i husstanden, brukt i Moro (Klemløpet) og etter hvert andre steder.
-- Én fil per person: <household_id>/<person_id>.jpg, et lite, kvadratisk JPEG-bilde beskåret på telefonen.
-- Bøtta er privat. Bildene vises med lenker som utløper, og bare husstanden kan se og endre dem.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ansikter', 'ansikter', false, 262144, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 262144, allowed_mime_types = array['image/jpeg'];

-- Husstanden er den første mappen i filnavnet. Et navn som ikke starter med en uuid gir null, altså ingen tilgang.
create function public.ansikt_husstand(navn text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select nullif(substring(navn from '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/'), '')::uuid;
$$;

create policy "Husstanden ser ansiktene sine"
  on storage.objects for select to authenticated
  using (bucket_id = 'ansikter' and public.is_household_member(public.ansikt_husstand(name)));

create policy "Husstanden laster opp ansikter"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'ansikter' and public.is_household_member(public.ansikt_husstand(name)));

create policy "Husstanden bytter ansikter"
  on storage.objects for update to authenticated
  using (bucket_id = 'ansikter' and public.is_household_member(public.ansikt_husstand(name)))
  with check (bucket_id = 'ansikter' and public.is_household_member(public.ansikt_husstand(name)));

create policy "Husstanden sletter ansikter"
  on storage.objects for delete to authenticated
  using (bucket_id = 'ansikter' and public.is_household_member(public.ansikt_husstand(name)));
