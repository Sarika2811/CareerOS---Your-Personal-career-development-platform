# CareerOS — GitHub & Vercel Deployment Steps

Because deployment was held for your personal local check first, follow these steps whenever you are ready to publish:

## 1. Push to GitHub
1. Create a new public repository named `careeros` on GitHub (`https://github.com/new`).
2. Add the remote and push from the project folder:
   ```bash
   git remote add origin https://github.com/<your-username>/careeros.git
   git branch -M main
   git push -u origin main
   ```

## 2. Deploy to Vercel
1. Sign in to [https://vercel.com](https://vercel.com) and click **Add New → Project**.
2. Import your `careeros` GitHub repository (Vercel auto-detects the **Next.js** preset).
3. Under **Environment Variables**, add:
   - `GEMINI_API_KEY` = your Google AI Studio key (`https://aistudio.google.com/apikey`)
   - `GEMINI_MODEL` = `gemini-2.5-flash`
   - `GEMINI_FALLBACK_MODEL` = `gemini-2.5-flash-lite`
   - *(Optional)* `GITHUB_TOKEN` = fine-grained public-repo read token (increases GitHub API limit for Repo Review)
4. Click **Deploy**.
5. Once live, verify `/api/health` returns `{"ok":true,"aiConfigured":true,...}` and run `PLAYWRIGHT_BASE_URL=https://your-app.vercel.app npm run test:e2e`.
