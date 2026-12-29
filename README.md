# SSC Prep Studio

## Run the app and admin service

1. Install Node.js 20.16+ or 22.3+.
2. Run `npm install`.
3. Copy `.env.example` to `.env`, set a unique admin password (at least 16 characters), a random session secret (at least 32 characters), and a Groq API key.
4. Run `npm start`, then open `http://localhost:4173`.
5. Open the **Admin** link and sign in with `ADMIN_PASSWORD`.

The admin can generate MCQs from a selectable-text PDF (up to 10 MB), a public web page URL, or pasted text. Generated questions are reviewed before saving and are stored by subject/unit in `.private-data/added-questions.json` for local development. When Firebase Admin credentials are configured, saved questions are stored in the `ssc_added_questions` Cloud Firestore collection instead. Deleting an added question is also available in the admin panel. Scanned/image-only PDFs are not supported yet.

Question generation sends the selected source text to Groq. Keep `.env` private; never put the Groq key, Firebase service-account credentials, session secret, or admin password in browser code or source control.

## Deploy to Vercel

1. Create a Firebase project and enable Cloud Firestore in Native mode.
2. Create a service-account key in Firebase Project Settings > Service Accounts. Import the GitHub repository into Vercel and set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` from the key's `project_id`, `client_email`, and `private_key` fields.
3. Also set `ADMIN_PASSWORD` (at least 16 characters), `SESSION_SECRET` (a random value of at least 32 characters), and `GROQ_API_KEY`. Set `SESSION_COOKIE_SECURE=true`.
4. Deploy the project. Vercel runs `server.mjs` as the Express function; `vercel.json` includes the app's root-level HTML, JavaScript, and CSS assets in that function.

Firebase service-account credentials must only be stored as Vercel environment variables, never in GitHub or chat. The app uses Firestore's Admin SDK on the server; the service account bypasses Firestore Security Rules, so admin APIs must remain protected by the configured admin password. Configure environment variables for each Vercel environment where the admin panel should work. Without Firebase credentials, Vercel will explicitly report that saved-question storage is not configured.
