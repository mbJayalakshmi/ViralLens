<<<<<<< HEAD
Your local README content
=======
GitHub README content
>>>>>>> ...# ViralLens — Chat With Your Documents

A private PDF workspace with document upload, version replacement, searchable text, grounded answers, page citations, and saved conversations.

## Start here

Read **DEPLOYMENT.md** before deploying. This is a full-stack source package, not a static website ZIP. The simplest deployment is to publish the existing Lovable project with its connected Lovable Cloud services.

```sh
cp .env.example .env
# Fill in your approved backend configuration before starting.
bun install --frozen-lockfile
bun run dev
```

Use a current Bun release and Node.js 22 or newer. Run tests with `bun run test -- --maxWorkers=2`. The production build command is `bun run build`; an external host still requires its own server deployment and service configuration.

## Source map

| Location | Responsibility |
| --- | --- |
| `src/routes/` | Workspace, sign-in, password reset, and shared page shell |
| `src/components/workspace.tsx` | Document management, chat, and source interface |
| `src/lib/documents.functions.ts` | Authenticated upload, processing, replacement, deletion, and source access |
| `src/lib/chat.functions.ts` | Retrieval and saved question-answer conversations |
| `src/lib/pdf.server.ts` | PDF text extraction with retained page boundaries |
| `src/lib/ai.server.ts` | Embeddings and grounded answer generation |
| `src/lib/document-rules.ts` | PDF validation, page chunking, and citation validation |
| `src/integrations/` | Generated authentication and backend integration |
| `drizzle/` | Database schema and initial SQL migration |
| `src/**/*.test.*` | Regression and routing tests |

## Stack and limits

TanStack Start, React 19, TypeScript, Tailwind CSS, Lovable Cloud, unpdf, and Lovable AI. The package lockfile pins the resolved dependencies.

PDFs must contain readable text, be at most 20 MB and 500 pages, and produce at most 1,500 chunks. Scanned PDFs require OCR, which is not implemented. Private document operations are authorized on the server and restricted by owner-scoped database and storage rules.

## What the archive does not include

No installed dependencies, generated build output, repository history, live environment settings, private credentials, user data, or uploaded PDFs are bundled. Managed project configuration is excluded. The source includes generated integration types and route declarations needed by the application.

The ZIP does not deploy automatically, migrate live services, or guarantee compatibility with an unspecified host. Follow the destination release checklist in **DEPLOYMENT.md**.

## Honest provenance

This project was developed with AI assistance. It is not represented as fully human-authored. Understand and review it before submission, and follow the assessment's disclosure requirements. It uses TanStack Start rather than the assessment's requested Next.js/Express stack; that mismatch remains unless the reviewer accepts the alternative.
=======
# ViralLens
AI-powered document chat application that lets users upload PDFs, ask questions, and receive accurate, document-grounded answers with page-level citations. Built with Next.js, Node.js, TypeScript, PostgreSQL,
>>>>>>> 39e511a93019b953deba5ec9c9d17e60a40a8e10
