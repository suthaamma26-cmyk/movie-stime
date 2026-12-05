# MOVIES TIME — Free Movie Download

A responsive Netflix-inspired movie catalogue starter with Supabase authentication, admin publishing, language/type filters, anime shelf, watchlist, browser video playback and an authorized-download control.

## Project files
- `index.html` — page structure and dialogs
- `styles.css` — responsive dark/red interface
- `app.js` — Supabase connection and app logic
- `supabase.sql` — tables, row-level security, storage buckets and policies

## 1. Create the free backend
1. Create a project at https://supabase.com/ and choose the free plan.
2. Open **SQL Editor** in the Supabase dashboard.
3. Paste all of `supabase.sql` and run it.
4. Open **Project Settings → API**. Copy the Project URL and the `anon` / publishable public key.
5. In `app.js`, replace:
   - `YOUR_SUPABASE_PROJECT_URL`
   - `YOUR_SUPABASE_ANON_KEY`
   Use the public anon/publishable key only. Never use a `service_role` or secret key in frontend code.

## 2. Create your admin account
1. Run the site and choose **Sign in → Create account**.
2. Verify your email if Supabase email confirmation is enabled.
3. In Supabase, open **Authentication → Users**, copy your account UUID.
4. In **SQL Editor**, run this query after replacing the UUID:

```sql
update public.profiles
set role = 'admin'
where id = 'YOUR_USER_UUID';
```

5. Refresh the site and sign in again. The account button will open the Admin dashboard.
6. Only promote accounts you control. Admin role changes must be done through the trusted Supabase dashboard/SQL, never from the public website.

## 3. Run locally
You can open `index.html` directly in a browser in many cases, but use a local static server for reliable ES-module loading:
- VS Code: install **Live Server**, right-click `index.html`, choose **Open with Live Server**.
- Or run `python -m http.server 8000` in this folder and open `http://localhost:8000`.

## 4. Publish for free
### GitHub Pages
1. Create a GitHub repository and upload these four files to its root.
2. Open **Settings → Pages**.
3. Select **Deploy from a branch**, choose `main` and `/ (root)`, then Save.
4. Wait for GitHub Pages to publish. Your website URL will be shown there.

### Cloudflare Pages
1. Push the folder to a GitHub repository.
2. In Cloudflare Dashboard choose **Workers & Pages → Create → Pages → Connect to Git**.
3. Select the repository. Framework preset: **None**; build command blank; output directory `/`.
4. Deploy.

The Supabase URL and public anon key in `app.js` are browser-visible by design. Security comes from Row Level Security (RLS) and Storage policies. Never publish secret keys.

## 5. Add content
In Admin dashboard:
1. Enter title, description, language, content type and year.
2. Upload a poster.
3. Upload a small MP4/WebM video file or provide a direct video URL you are authorized to stream.
4. Tick the download option only if you have the legal right to offer downloads.
5. Publish.

Anime titles are automatically shown in the Anime corner. Other titles appear in Featured titles. The filters search titles, descriptions and languages.

## Important limits and production notes
- Free hosting/database/storage plans have quotas and can change. They are not unlimited. Large HD video libraries generally need paid object storage and a video delivery/CDN service.
- This starter's direct upload limit is 100 MB. For larger files, use resumable uploads or a dedicated video hosting/transcoding provider.
- The demo uses public storage URLs so published videos can play without signed-in access. Do not upload copyrighted or private media. For private licensed media, change the video bucket to private and implement short-lived signed URLs on a trusted backend.
- The browser's `download` attribute may be ignored for cross-origin URLs; a host may open or stream the file instead. For reliable downloads, serve the authorized file from your own storage/domain with suitable download headers.
- This starter includes a simple admin publishing/deletion workflow. It does not yet include episode management, payments, DRM, analytics, subtitle tracks, or transcoding.
- Add a privacy policy, terms, takedown/contact process and age-appropriate content controls before making the site public.
- Only distribute, stream or offer downloads for content you own, have licensed, or are otherwise legally authorized to share.
