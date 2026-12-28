# Personal Workout Tracker

First slice: the gym workout screen, running on example workouts and saving in the browser (IndexedDB).

    npm install
    npm run dev      # develop
    npm test         # workout logic tests
    npm run build    # output in dist/; Cloudflare then runs: npx wrangler deploy (see wrangler.jsonc)

Done: set completion and undo, skip, add/remove set, add/remove exercise (session only), supersets,
rest timer, previous performance, history, resume, rotation, offline app shell, copy JSON backup.

Not yet: exercise library and workout builder, Supabase sign-in and sync, restore/CSV export,
reordering, editing history, automatic advance settings, exercise timer, lb units, activities.

Data stays on the one device. Edit data/exercises.yaml and data/workouts.yaml to use your own,
then run `npm test` to check them and rebuild.
