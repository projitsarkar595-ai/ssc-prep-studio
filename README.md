# SSC Prep Studio

## Run the app and admin service

1. Install Node.js 20.16+ or 22.3+.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and set a unique admin password (at least 16 characters) and a Groq API key.
4. Run `npm start`, then open `http://localhost:4173`.
5. Open the **Admin** link and sign in with `ADMIN_PASSWORD`.

The admin can generate MCQs from a selectable-text PDF (up to 10 MB), a public web page URL, or pasted text. Generated questions are reviewed before saving and are stored by subject/unit in `.private-data/added-questions.json`. Deleting an added question is also available in the admin panel. Scanned/image-only PDFs are not supported yet.

Question generation sends the selected source text to Groq. Keep `.env` private; never put the Groq key or admin password in browser code. For deployment, use HTTPS and set `SESSION_COOKIE_SECURE=true`. The app must be served by this Node server (not opened directly as a local HTML file) for saved questions and admin features to work.
