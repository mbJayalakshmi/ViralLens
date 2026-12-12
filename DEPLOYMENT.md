# ViralLens deployment guide

## Read this first

This archive contains the complete application source, not a ready-to-upload static website. ViralLens uses TanStack Start with server rendering and authenticated server functions. Uploading the ZIP into a static website directory will not run PDF processing or chat.

The hosting destination has not been specified, so a deployment to an external host has **not** been verified. No error-free deployment guarantee is made. Do not treat a successful local preview or unit test as proof that a production deployment works.

## Recommended: publish the existing Lovable project

1. Open the existing project in Lovable and check the preview.
2. Click **Publish**, then **Publish changes**.
3. Test registration, email confirmation, sign-in, PDF upload, a cited question, a follow-up, refresh, opening a source, and deletion on the published URL.
4. Connect a custom domain if needed after publishing.

Publishing updates application code. The current Lovable Cloud accounts, database, and storage remain in place; they are not copied by this ZIP. Database changes affect the connected backend immediately, independently of publishing.

## Local development

Use a current Bun release and Node.js 22 or newer. From the extracted folder:

```sh
cp .env.example .env
bun install --frozen-lockfile
bun run dev
```

Fill the empty public and server backend settings using configuration approved for your own deployment before starting the app. The ZIP deliberately contains no live `.env` or private credentials. The application requires the actual backend, not just these variable names.

Run the included checks:

```sh
bun run test -- --maxWorkers=2
```

For a production build on your own machine or host:

```sh
bun run build
```

That command is an instruction for your destination; an external production build has not been executed or certified as part of this export. Keep the committed lockfile and install with `--frozen-lockfile` rather than silently upgrading dependencies.

## Hosting outside Lovable

Choose a host that runs the server application as well as static assets. The existing Vite configuration uses Nitro with a default Cloudflare module target outside the sandbox. A Cloudflare deployment must deploy the generated server application and assets together, with the runtime configuration required by its generated deployment configuration. A Vercel or other server-host deployment needs the appropriate Nitro target and host-specific setup; this export does not include an untested configuration for them.

Ordinary static-only cPanel hosting, GitHub Pages, or a static-files-only upload is insufficient. `vite preview` is not the production server for this full-stack app.

Before external deployment:

- Configure the public `VITE_*` settings at **build time**; they become browser-visible.
- Configure `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` for **server execution**. These are the integration's variable names; the connected service is Lovable Cloud.
- Keep private credentials only in the destination's server secret store. No private credential is included or needed in browser code.
- Ensure managed AI access is configured for the external server. The current embedding and answer functions use Lovable's AI gateway; exporting source does not export its managed credential, credit balance, or permission to use models. External AI access remains unverified. Do not assume AI works merely because sign-in works.
- Add the destination origin and `/reset-password` URL to permitted sign-in and email redirect settings. Verify email confirmation and password recovery on that actual origin.
- Preserve server function authentication, CSRF protection, private storage, and owner-scoped access rules. Do not disable them to make deployment pass.
- Check PDF processing fits the destination's execution time and memory limits. This app handles processing in a request; a short timeout can interrupt longer uploads.
- Follow the current official hosting guides rather than guessing an output directory or copying only browser assets.

Guides:

- https://docs.lovable.dev/tips-tricks/deployment-hosting-ownership
- https://tanstack.com/start/latest/docs/framework/react/guide/hosting
- https://nitro.build/deploy

## Database and storage portability

The `drizzle/` folder contains the schema and the SQL migration defining the tables, vector retrieval, access rules, and private storage integration. It contains no live users, messages, document records, or PDF files.

If retaining Lovable Cloud, do not rerun the initial migration against the existing database. If moving services, migrate accounts, database data, and private storage separately and verify ownership and access at the destination. Plain PostgreSQL alone does not replace the authentication and storage services this app uses. The migration is a structural reference, not a backup of your live workspace.

`drizzle.config.ts` is part of the original managed migration workflow; do not assume it is a turnkey external database provisioning command.

The generated privileged client is included because it is source, but the current document and chat flows use authenticated, owner-scoped access instead. Do not add an administrator credential merely to make ordinary reads work. Lovable Cloud's administrator key and database password are not available for export.

## Release checklist

- [ ] Clean dependency installation succeeds from this ZIP.
- [ ] Tests pass on the destination.
- [ ] Production build succeeds using the chosen host's target.
- [ ] Both server requests and assets are deployed.
- [ ] Required settings exist at build time and runtime.
- [ ] Registration, confirmation, sign-in, and password recovery work.
- [ ] Upload a small real PDF and ask a question supported by it.
- [ ] Confirm the cited answer is saved and survives refresh.
- [ ] Ask a follow-up and open the correct source page.
- [ ] Replace a PDF and verify only the active version is searched.
- [ ] Delete a document and verify its files and cited content are removed.
- [ ] Verify another account cannot access that workspace.
- [ ] Review production errors, costs, execution limits, and security findings.

## Authorship and assessment requirements

This project is AI-assisted. Renaming variables, reformatting files, or deleting comments does not make it human-authored. Review and understand the code, make your own changes, and disclose AI assistance according to the assessment's rules. No claim of fully human-written code is made.

The assessment originally requested Next.js and Express. This project uses TanStack Start instead because that is the supported stack in this environment. Packaging the code does not resolve that requirement mismatch. Confirm whether the alternative is acceptable before submission. No demo video is included.