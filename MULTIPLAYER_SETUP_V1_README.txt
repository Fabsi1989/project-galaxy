PROJECT GALAXY · Multiplayer foundation v1

This is an additive Supabase migration. It does not modify or delete existing
game_saves, commander_profiles, commander_rankings, or browser-local saves.

SETUP
1. Open the Supabase project connected to PROJECT GALAXY.
2. Open SQL Editor and create a new query.
3. Paste the complete contents of MULTIPLAYER_SETUP_V1.sql.
4. Run it once.
5. In the app, sign in and open the browser console; the next integration step
   will call get_or_create_my_planet() and display the server-created homeworld.

IMPORTANT
- Do not expose or paste the Supabase service_role/secret key.
- The publishable/anon key in config.js is intended for browser use.
- Existing cloud saves remain untouched. This first migration creates a separate
  server-owned planet record; it does not yet import or overwrite old saves.
- PvP, resource production, building queues, and fleet missions are not server
  authoritative yet. Those will be added through validated database RPCs before
  enabling player-vs-player combat.
