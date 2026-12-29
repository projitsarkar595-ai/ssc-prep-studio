# SSC Prep Studio

## Run the app and admin service

1. Install Node.js 20.16+ or 22.3+.
2. Run `npm install`.
3. Copy `.env.example` to `.env`, set a unique admin password (at least 16 characters), a random session secret (at least 32 characters), and a Groq API key.
4. Run `npm start`, then open `http://localhost:4173`.
5. Open the **Admin** link and sign in with `ADMIN_PASSWORD`.

The admin can generate MCQs from a selectable-text PDF (up to 10 MB), a public web page URL, or pasted text. Generated questions are reviewed before saving and are stored by subject/unit in `.private-data/added-questions.json` for local development. If `DATABASE_URL` is set, saved questions use the `ssc_added_questions` table in Neon instead. Deleting an added question is also available in the admin panel. Scanned/image-only PDFs are not supported yet.

Question generation sends the selected source text to Groq. Keep `.env` private; never put the Groq key, database URL, session secret, or admin password in browser code or source control.

## Deploy to Vercel

1. Create a Neon database and add its connection string as `DATABASE_URL` in the Vercel project environment variables.
2. Import the GitHub repository into Vercel and configure `ADMIN_PASSWORD` (at least 16 characters), `SESSION_SECRET` (a random value of at least 32 characters), and `GROQ_API_KEY`. Set `SESSION_COOKIE_SECURE=true`.
3. Deploy the project. Vercel runs `server.mjs` as the Express function; `vercel.json` includes the app's root-level HTML, JavaScript, and CSS assets in that function.

The app requires `DATABASE_URL` on Vercel because serverless filesystem storage is not persistent. Configure environment variables for each Vercel environment where the admin panel should work. Do not paste secrets into GitHub or chat.
