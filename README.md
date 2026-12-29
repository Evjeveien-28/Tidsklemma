# Tidsklemma

Tidsklemma er hjemme-appen vår i Evjeveien 28: én app med flere deler, der hver del har sin egen side. pnpm + Turborepo + Next.js + Supabase, deployet på Vercel.

## Struktur

```
apps/
  tidsklemma/          Next.js-appen (Vercel Root Directory: apps/tidsklemma)
    app/               Startside, innlogging, og én mappe per del
    deler.ts           Listen over deler som vises på startsiden
    proxy.ts           Fornyer innloggingen og sender utloggede til /logg-inn
    app/passkey.ts     Hjelpefunksjoner for innlogging med Face ID/fingeravtrykk (passkeys)
packages/
  ui/                  Delte React-komponenter (@hjem/ui)
  db/                  Supabase-klienter for nettleser, server og proxy (@hjem/db)
  config/              Felles TypeScript-oppsett (@hjem/config)
supabase/
  migrations/          Databaseskjema. Husstand i `public`, ett schema per del.
```

## Kom i gang

```bash
pnpm install
cp apps/tidsklemma/.env.example apps/tidsklemma/.env.local   # fyll inn Supabase-URL og publishable-nøkkel
pnpm dev
```

Appen kjører på http://localhost:3000.

## Oppsett

**Supabase** (ett prosjekt, `hzyjshudlfciedqufuva`):

Endringer i databasen gjøres i nettleseren: lim inn hver fil i `supabase/migrations/` i **SQL Editor** og trykk **Run**, i rekkefølge, én gang per fil.

1. Kjør migrasjonene.
2. **Authentication → URL Configuration**: Site URL = `https://tidsklemma.vercel.app`. Redirect URLs: `https://tidsklemma.vercel.app/**`, `http://localhost:3000/**` og `https://*-evjeveien28.vercel.app/**` (forhåndsvisninger). Bruk aldri et bredere mønster som `https://tidsklemma-*.vercel.app/**`, som også slipper gjennom andres prosjekter.
3. **Authentication → Passkeys**: slå på passkeys. Relying Party ID = `tidsklemma.vercel.app`, navn = `Tidsklemma`, origin = `https://tidsklemma.vercel.app`. Passkeys virker bare på produksjonsadressen; lokalt og i forhåndsvisninger brukes e-postlenken.
4. **Authentication → Hooks → Before User Created**: velg Postgres-funksjonen `public.hook_bare_inviterte`. Den stopper alle som ikke er invitert.
5. **Authentication → Sign In / Providers**: slå på **Allow new users to sign up**. Gjør dette *etter* steg 4, ellers kan hvem som helst lage konto i mellomtiden.

6. **Integrations → Data API → Settings**: legg til schemaene til delene (`planter`, `kalender`) under **Exposed schemas**, og slå på de nye tabellene (`public.household_people`, `planter.planter`, `planter.vanninger`, `planter.innstillinger`, `kalender.avtaler`, `kalender.deltakere`, `kalender.varsler`) og funksjonen `kalender.varsle` under **Exposed tables**. Nye tabeller er ikke eksponert som standard. RLS bestemmer fortsatt hvem som ser hva.

**Pl@ntNet** (bildegjenkjenning av planter): lag en gratis konto på my.plantnet.org og legg API-nøkkelen inn i Vercel som `PLANTNET_API_KEY` (Production og Preview). Den brukes bare på serveren og skal ikke ha `NEXT_PUBLIC_` foran.

**Middag**: kjør `20261114000000_middag.sql` `20261116000000_middag_tilbud.sql` `20261118000000_middag_meny.sql` og `20261120000000_middag_agent.sql`, `20261121000000_middag_basisvarer.sql` `20261122000000_middag_sett.sql` `20261123000000_middag_kommende_tilbud.sql` `20261124000000_middag_grenser.sql` `20261125000000_middag_utfylling.sql` og `20261126000000_middag_laas.sql` (krever push-migrasjonen for hemmeligheten og jobben). Legg til schemaet `middag` under Exposed schemas og slå på `middag.innstillinger`, `middag.allergier`, `middag.oppskrifter`, `middag.tilbud`, `middag.bestillinger`, `middag.menyer` og `middag.sett` under Exposed tables. Ukens tilbud hentes hver natt fra eTilbudsavis/Tjek (`app/middag/tilbud-hent.ts`) via `/api/middag/tilbud`, og postnummeret slås opp hos Kartverket.

**Pakkeliste**: kjør `20261128000000_pakkeliste.sql` `20261129000000_pakkeliste_agent.sql` `20261130000000_pakkeliste_innstillinger.sql` og `20261201000000_pakkeliste_ny_runde.sql`. Legg til schemaet `pakkeliste` under Exposed schemas og slå på `pakkeliste.turer`, `pakkeliste.ting`, `pakkeliste.innstillinger` og `pakkeliste.alltid` under Exposed tables.

**Handleliste**: kjør `20261117000000_handleliste.sql` (og `20261202000000_handleliste_lenke.sql` for lenker på varer). Legg til schemaet `handleliste` under Exposed schemas og slå på `handleliste.varer` under Exposed tables.

**Push-varsler**: lag et nøkkelpar (VAPID) og legg det inn i Vercel (Production og Preview): `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (offentlig) og `VAPID_PRIVATE_KEY` (hemmelig, bare på serveren). Slå på utvidelsene `pg_cron` og `pg_net` under Database → Extensions før `20261024000000_push.sql` kjøres. Migrasjonen lager en jobb som kaller `/api/push/planter` hvert kvarter, med en hemmelighet som bare ligger i databasen (`privat.hemmeligheter`). Slå på `push_abonnement`, `push_innstillinger` og funksjonene `fjern_push_abonnement`, `push_planter_grunnlag` og `kalender.push_mottakere` under Exposed tables. På iPhone virker push bare når appen er lagt på hjemskjermen. Hver person slår det på under Meg → Varsler.

Nye medlemmer inviteres fra **Husstand** i appen. Den inviterte logger inn med e-posten sin på https://tidsklemma.vercel.app og blir meldt inn automatisk.

Den aller første husstanden og brukeren ble laget manuelt (**Authentication → Users → Add user**, deretter i SQL Editor):
```sql
with h as (
  insert into public.households (name) values ('Evjeveien 28') returning id
)
insert into public.household_members (household_id, user_id)
select h.id, u.id from h, auth.users u
where u.email in ('...');
```

**Vercel** (ett prosjekt, https://tidsklemma.vercel.app): Root Directory `apps/tidsklemma`, og miljøvariablene `NEXT_PUBLIC_SUPABASE_URL` og `NEXT_PUBLIC_SUPABASE_ANON_KEY` for Production og Preview.

## Ny del

1. Lag `apps/tidsklemma/app/<del>/page.tsx`. Alle sider krever innlogging automatisk.
2. Legg delen til i `apps/tidsklemma/deler.ts`, så vises den på startsiden.
3. Lag en ny migrasjon i `supabase/migrations/` med delens eget schema, `grant usage on schema <del> to authenticated`, og RLS på alle tabeller.
4. Kjør migrasjonen i SQL Editor, legg schemaet til under **Exposed schemas** og tabellene under **Exposed tables** (Integrations → Data API → Settings), og legg det til i `gen:types` i `packages/db/package.json`.

I koden når du delens tabeller med `supabase.schema("<del>").from("...")`.

## Deler

- **Familiekalender** (`app/familiekalender`, schema `kalender`): avtaler for hele husstanden, med hvem som skal være med i hver sin farge. Personene, også de uten app, ligger i `public.household_people` og redigeres på Husstand-siden. Uke er standard, med en kort oppsummering øverst og en strek for nå. Månedsvisning går bare fremover. Nye, endrede og avlyste avtaler gir de andre et varsel i appen (`kalender.varsle`), som står til det er markert som sett. Endring av bare tittel eller sted varsler ikke.
- **Planter** (`app/planter`, schema `planter`): husstandens planter og vanning. Plantelisten med norske navn og vanningsintervall ligger i `app/planter/katalog.ts`. «Ta bilde» sender bildet via `app/planter/gjenkjenn/route.ts` til Pl@ntNet, og treffet kobles til listen via art, slekt eller familie. Vinterintervallet brukes oktober–mars. Startsiden viser en rød prikk når noe trenger vann.
- **Moro** (`app/moro`): morsomme ting for familien, som fliser. Første er **Klemløpet** (`app/moro/klemlopet`): dra ansiktet til et barn gjennom stua og fram til en forelder, uten å dunke borti noe. Alle banene er dinosaur-baner, i Dinodalen og Elvelandet, fra lett til vanskelig. Elvelandet har broer, en vindebru som heises opp og ned og geysirer som spruter (`tidsstyrte` i `baner.ts`). Begge varsler før de blir i veien. Når barnet er fram, fyller en feiring skjermen med de to ansiktene som klemmer, hjerter og konfetti (`feiring.tsx`). De er data i `baner.ts`, kollisjonene ligger i `fysikk.ts`, og spillet tegnes på et lerret (`motor.ts`) som tar hele skjermen. Nye baner sjekkes med `node scripts/klemlopet-loser.mjs` (fra `apps/tidsklemma`), som finner ut om hver bane og alle stjernene kan nås, også med sakte fingre. Stjernene lagres bare på telefonen. Ansiktene er bilder som legges inn på personene under Husstand: man drar og zoomer bildet i en sirkel, og bare et lite utsnitt (256 × 256 JPEG) lagres i den private Storage-bøtta `ansikter`, som `<household_id>/<person_id>.jpg`. Bare medlemmer av husstanden kan lese eller endre dem.
  - **Mat dinosauren** (`app/moro/mat-dinosauren`): dinosauren sier hvor mye mat den vil ha, og barnet drar eller trykker maten til munnen mens den teller høyt. Tre nivåer: 1–3 og 1–5, der runden er ferdig når tallet er nådd, og opp til 10, der barnet teller selv og sier «Værsågod!». Får den for mye, promper den og spytter ut det som var for mye. Tallene leses opp med nettleserens norske stemme (`app/moro/tale.ts`), og lydene lages i nettleseren (`app/moro/lyd.ts`), felles for spillene. Dinosaurene i Klemløpet promper også av og til.
  - **Stemmen** som leser opp i spillene, kan velges nederst på Moro-siden. Der vises stemmene telefonen gir appen, så man kan prøve dem. Valget lagres bare på telefonen (`moro:stemme` i localStorage). Uten eget valg brukes en forbedret norsk stemme, helst Henrik.
  - **Bokstavdyrene** (`app/moro/bokstavdyrene`): hver bokstav er et dyr som begynner på bokstaven, er formet som den og sier lyden sin (S er en slange som sier «sssss»). Tre spill: Dyrene (trykk og hør), Navnetoget (fyll vognene med bokstavdyr til de staver et fornavn fra Husstand) og Hvem sier det? (hør lyden og finn dyret). Dyrene er SVG-tegninger i `dyr.ts`. Foreløpig finnes A D E H K N P R S, og bokstaver uten dyr vises som vanlige bokstavklosser.
  - **Dinoritt** (`app/moro/dinoritt`): velg hvem som skal ri og hvilken dinosaur (Rex, Trixi eller Lulu), så løper den av seg selv mot resten av husstanden, som venter i mål. Trykk for å hoppe over steiner, busker, lava, stokker og vulkaner, og trykk en gang til i lufta for et prompehopp. Treffer man noe, snubler dinosauren og blir litt treg, men man kan ikke tape. Tre nivåer med ulik fart og lengde. Banen lages tilfeldig hver gang (`motor.ts`), og eventyrmusikken lages i nettleseren (`musikk` i `app/moro/lyd.ts`).
- **Pakkeliste** (`app/pakkeliste`, schema `pakkeliste`): turer med en pakkeliste per person og felles. Alle i husstanden krysser av og ser hva de andre har pakket. Fjernede ting beholdes, og låste lister huskes, så agenten kan lære hva familien pleier å ta med. Agenten bestilles når turen lages, og på nytt når turen endres (det man har lagt til selv blir stående). Den får turen, hvem som er med, været (`app/pakkeliste/vaer.ts`: Kartverket/Open-Meteo for stedet, Meteorologisk institutt for varselet) og låste lister fra før.
- **Handleliste** (`app/handleliste`, schema `handleliste`): felles handleliste for husstanden. «melk, 2 brød» blir to varer, og prisen anslås fra Odas søk (`app/handleliste/oda.ts`). Ukens tilbud fra Middag vises ved varene. Varer kan knyttes til en butikk, og listen grupperes da per butikk.
- **Middag** (`app/middag`, schema `middag`): oppskriftsbok og innstillinger for ukesmenyen (steg 1 av 5, se issue #28). Lim inn en lenke, så leses oppskriften fra dataene siden legger ut for Google (schema.org Recipe, `app/middag/les-oppskrift.ts`). Stjernemerkede oppskrifter foretrekkes. Innstillingene har dager, butikker i prioritert rekkefølge, hvor mange butikker man vil handle i, og allergier med grad og håndtering. Ukesmenyen har tre forslag per dag fra kokeboka, og handlelisten for uka viser prisen per butikk (`app/middag/pris.ts`) og kan sendes til Handleliste. «Planlegg uka» lager en bestilling, og appen starter middagsagenten: en planlagt oppgave på claude.ai som henter bestillingen via `/api/middag/agent/*`, lager menyen etter instruksjonene i `app/middag/agent/oppgave.ts` og lagrer den. Oppgaven kjører også søndag kveld for husstander med automatisk meny. Appen trenger `MIDDAG_AGENT_URL` og `MIDDAG_AGENT_TOKEN` i Vercel (fra oppgavens API-trigger), og agentens miljø trenger nøkkelen fra `privat.hemmeligheter` (`middag-agent`) som network secret i headeren `x-agent-key`.

## Brukere

Fornavn lagres på brukeren i Supabase (`user_metadata.fornavn`) fra «Meg» (ikonet øverst til høyre). `public.husstandens_medlemmer()` gir husstanden hverandres fornavn.

## Regler

- Repoet er **offentlig**. Aldri commit `.env`-filer, nøkler eller passord.
- Bare `anon`/`publishable`-nøkkelen skal brukes i appen. `service_role` hører aldri hjemme i koden.
- Alle tabeller skal ha RLS. Bruk `public.is_household_member(household_id)` i policyene.
- Jobb i branches og merge via pull request. CI kjører typecheck og build på hver PR.
