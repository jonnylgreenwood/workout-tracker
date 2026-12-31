# Personal Workout Tracker

First slice: the gym workout screen, running on example workouts and saving in the browser (IndexedDB).

    npm install
    npm run dev      # develop
    npm test         # workout logic tests
    npm run build    # output in dist/; Cloudflare then runs: npx wrangler deploy (see wrangler.jsonc)

Done: gym screen, workout and exercise builder, history, Supabase sign-in and sync.

## Sync setup
1. Run supabase/schema.sql in the Supabase SQL editor.
2. Add your user, then turn off new sign-ups.
3. Put the project URL and publishable key in src/config.ts.

Sync stores one row per exercise, workout, finished session and note. The newest edit wins.
A workout in progress stays on the device doing it until it is finished.

Also: swap or remove exercises mid-workout, edit or delete past workouts.

Not yet: restore/CSV export, automatic advance settings, exercise timer,
lb units, activities.

data/*.yaml is only the starting content for a new device; edit workouts in the app.
