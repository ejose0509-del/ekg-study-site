# EKG Study

A study site for our class's NHA Certified EKG Technician (CET) exam prep.

- **Electrode placement**: 3D and 2D games (practice, timed challenge, and scenarios: stress test, telemetry, right-sided, posterior, amputation, cast, dextrocardia). Every electrode position is measured from real anatomy (BodyParts3D).
- **Rhythm strips**: real 6-second strips from the MIT-BIH databases, labeled by expert annotators.
- **12-lead EKGs**: real PTB-XL 12-leads with cardiologists' diagnoses.
- **Flashcards**: spaced repetition (Again / Hard / Good / Easy).
- **Accounts and leaderboard**: email + password sign-up with Yellow Day / Blue Day, stored in Supabase.

Sources and licenses are listed on the site's Sources page.

## Develop

```
npm install
npm run dev
```

The database schema is in `supabase/schema.sql`. The Supabase URL and publishable key in `src/config.js` are public by design; Row Level Security controls access.
