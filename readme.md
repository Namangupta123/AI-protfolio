# AI Portfolio Chatbot

> A RAG-powered chatbot that lets recruiters ask anything about you — your skills, projects, and experience — and get instant, streaming answers. Fork it, drop in your own data, and ship your own interactive AI portfolio.

![Next.js](https://img.shields.io/badge/Next.js-16.2-black?logo=next.js)
![FastAPI](https://img.shields.io/badge/FastAPI-0.169-009688?logo=fastapi)
![Supabase](https://img.shields.io/badge/Supabase-pgvector-3ECF8E?logo=supabase)
![Groq](https://img.shields.io/badge/Groq-LLaMA_4-F55036?logo=groq)
![Python](https://img.shields.io/badge/Python-3.11+-3776AB?logo=python)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)
![License](https://img.shields.io/badge/License-MIT-285D62)

---

## Demo

![AI Portfolio Demo](demo.png)

---

## How It Works

```
Recruiter types a question
        │
        ▼
┌─────────────────────────┐
│   Next.js Edge Route    │  ← Guardrails: blocks injection,
│   /api/chat             │    toxicity & PII before anything reaches the LLM
└────────────┬────────────┘
             │ clean request
             ▼
┌─────────────────────────┐
│   FastAPI Backend       │
│   /chat                 │
│                         │
│  1. Embed the query     │  ← FastEmbed MiniLM or HuggingFace API (384 dims)
│  2. Vector search       │  ← Supabase pgvector (cosine similarity, top 8)
│  3. Build RAG prompt    │
│  4. Stream LLM response │  ← Groq (LLaMA 4 Scout)
└────────────┬────────────┘
             │ streaming tokens
             ▼
    Chat UI renders with
    typewriter animation
```

---

## Features

- **Streaming responses** — tokens stream in real time, no waiting for full generation
- **Reviewed project context** — published case study facts remain available alongside résumé retrieval
- **RAG pipeline** — answers use the active résumé and available reviewed project facts
- **Public MCP endpoint** — AI clients can look up résumé facts, browse projects, get links, and book a call
- **Guardrails** — prompt injection, toxicity, and PII checks on every request (edge runtime)
- **Session persistence** — chat history survives page refreshes via `sessionStorage`
- **Starter questions** — three direct prompts on the landing screen
- **Book a Call CTA** — header link to your calendar (Cal.com or any URL)
- **Dark / light theme** — light by default, togglable in the navbar
- **Fully responsive** — works on mobile, tablet, and desktop

### Coastal Ink portfolio content

The visitor site includes a Quip-led landing page and three case studies with high-level system flows for ChefGPT, Gramify, and Git Commit Tracker. The canonical file is [`portfolio/projects.json`](portfolio/projects.json); follow [`portfolio/README.md`](portfolio/README.md) to update reviewed facts and assets, then run `node scripts/sync-portfolio-content.mjs` from the repository root. The sync script validates content and copies it into the separate Vercel frontend and Render backend roots. Published projects enter Quip's curated context; the admin PDF upload updates résumé retrieval separately.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend framework | Next.js 16 (App Router, React 19) |
| Styling | Tailwind CSS, shadcn/ui (Radix primitives) |
| Animations | Framer Motion |
| AI SDK | Vercel AI SDK (`ai` v6, `@ai-sdk/react` v3) |
| Markdown rendering | `react-markdown` + `remark-gfm` |
| Guardrails | `@llm-guardrails/core` (injection, toxicity, PII) |
| Theming | `next-themes` |
| Backend framework | FastAPI + Uvicorn |
| LLM provider | Groq (`openai/gpt-oss-120b`) |
| Embeddings | `all-MiniLM-L6-v2` (384 dims) — local FastEmbed/ONNX by default, or HuggingFace Inference API |
| RAG orchestration | LangChain (`MarkdownHeaderTextSplitter`) |
| Vector database | Supabase (PostgreSQL + pgvector) |

---

## Prerequisites

Make sure you have these installed and accounts created before starting:

- **Node.js** ≥ 18 and **npm** ≥ 9
- **Python** ≥ 3.11
- A **[Supabase](https://supabase.com)** account (free tier is enough)
- A **[Groq](https://console.groq.com)** API key (free tier available)
- *(Optional)* A **[Hugging Face](https://huggingface.co)** access token — only if you use the Inference API instead of the local model

---

## Quick Start

> **First time?** Complete the [one-time setup](#getting-started) below first (Supabase, env files, data ingestion). Once that's done, use these scripts every time you want to run the project locally.

### Mac / Linux

```bash
./run.sh
```

### Windows

Double-click `run.bat`, or run it from Command Prompt:

```bat
run.bat
```

Both scripts will:
1. Check that your `.env` files exist (and exit with a clear message if they don't)
2. Create the Python virtual environment on first run
3. Install backend and frontend dependencies automatically (skipped on subsequent runs)
4. Start the FastAPI backend on `http://localhost:8000`
5. Start the Next.js dev server on `http://localhost:3000`
6. Open your browser automatically after a few seconds

Press **Ctrl+C** (Mac/Linux) to stop both servers at once. On Windows, close the two terminal windows that open.

---

## Getting Started

### 1. Fork & Clone

```bash
# Fork this repo on GitHub, then clone your fork
git clone https://github.com/Namangupta123/AI-protfolio.git
cd AI-protfolio
```

---

### 2. Set Up Supabase

1. Create a new project at [supabase.com](https://supabase.com).
2. In your project dashboard, open the **SQL Editor**.
3. Paste and run the entire contents of [`Backend/supabase_setup.sql`](Backend/supabase_setup.sql).

This creates:
- The `pgvector` extension
- Versioned `resume_versions` and `documents` tables
- An IVFFlat index for fast cosine similarity search
- Private, service-role-only RAG functions
- An atomic activation function so failed uploads cannot replace live data

> **Important:** Build the IVFFlat index *after* you ingest your data (Step 3) for best performance. You can re-run the index creation line from the SQL file at that point.

---

### 3. Set Up & Run the Backend

```bash
cd Backend

# Create and activate a virtual environment
python -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Edit .env and fill in all values (see Environment Variables section below)
```

**Populate your knowledge base:**

Edit [`Backend/resume.md`](Backend/resume.md) (or whichever file `KNOWLEDGE_BASE_FILE` points to) with your resume, projects, skills, and anything else you want the AI to know about you. The more detail you add, the better the answers.

**Ingest your data into Supabase:**

```bash
python ingest.py
```

This splits your markdown file by headers, generates embeddings for each chunk, and stores them in Supabase. By default it uses the **local** MiniLM model via FastEmbed/ONNX (first run downloads ~90MB into the cache; later runs are free and offline). This stays well under 512MB of RAM, so it works on Render's free instance. Set `EMBEDDING_PROVIDER=huggingface` to use the HuggingFace Inference API instead. You only need to re-run this when your knowledge base changes, or after switching embedding providers.

**Start the API server:**

```bash
uvicorn main:app --reload --port 8000
```

The backend is now running at `http://localhost:8000`. You can verify it with:

```bash
curl http://localhost:8000/health
# → {"status":"ok"}
```

---

### 4. Set Up & Run the Frontend

```bash
cd Frontend

# Install dependencies
npm install

# Configure environment variables
cp .env.example .env.local
# Edit .env.local and fill in all values (see Environment Variables section below)

# Start the dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — your portfolio chatbot is live.

---

## Environment Variables

### Backend (`Backend/.env`)

| Variable | Required | Description |
|---|---|---|
| `SUPABASE_URL` | Yes | Your Supabase project URL (`https://<id>.supabase.co`) |
| `SUPABASE_SERVICE_KEY` | Yes | Service role key from Supabase → Project Settings → API |
| `GROQ_API_KEY` | Yes | API key from [console.groq.com](https://console.groq.com) |
| `EMBEDDING_PROVIDER` | No | Embedding backend. `local` (default) runs MiniLM on CPU via FastEmbed/ONNX. `huggingface` uses the HuggingFace Inference API. |
| `HUGGING_FACE_API_KEY` | Only if `EMBEDDING_PROVIDER=huggingface` | Access token from [huggingface.co/settings/tokens](https://huggingface.co/settings/tokens). Not needed for local embeddings. |
| `FRONTEND_URL` | No | Origin allowed by CORS. Defaults to `http://localhost:3000` |
| `KNOWLEDGE_BASE_FILE` | Yes | Path to your resume/knowledge base markdown file. |
| `SYSTEM_PROMPT_FILE` | YES | Path to the AI persona file. |
| `CUSTOM_SYSTEM_PROMPT` | No | Overrides the system prompt file entirely. Set this in your production environment to keep the prompt private without committing it to the repo. Template in `Backend/.env.example`. |
| `ADMIN_API_SECRET` | Production admin | Long random server-to-server secret. Use the same value in the frontend deployment. |
| `RESUME_STORAGE_BUCKET` | No | Private bucket for uploaded PDFs. Defaults to `portfolio-resumes`. |

Both providers use `sentence-transformers/all-MiniLM-L6-v2` (384 dimensions), so the Supabase `documents` table does not change. Ingest and `/chat` must use the same provider — re-run `python ingest.py` if you switch.

**Local model (default)** — set `EMBEDDING_PROVIDER=local` or omit it. Embeddings run on your CPU via FastEmbed (ONNX Runtime), not PyTorch. That keeps memory around ~150MB, which fits Render's 512MB plan. No HuggingFace token and no Inference credits. Do **not** install `sentence-transformers` on a 512MB host — loading PyTorch will OOM-kill the instance.

**HuggingFace Inference API** — set `EMBEDDING_PROVIDER=huggingface` and `HUGGING_FACE_API_KEY` to a token from [huggingface.co/settings/tokens](https://huggingface.co/settings/tokens). The backend calls HuggingFace's hosted endpoint instead of loading the model locally. This needs remaining Inference Provider credits; if you hit `402 Payment Required`, switch back to `local` and re-ingest.

### Frontend (`Frontend/.env.local`)

| Variable | Required | Description |
|---|---|---|
| `BACKEND_URL` | Yes | URL of your running FastAPI backend (e.g. `http://localhost:8000`) |
| `NEXT_PUBLIC_NAME` | Yes | Your full name — displayed in the hero and input placeholder |
| `NEXT_PUBLIC_TITLE` | Yes | Your title or tagline — shown in the navbar |
| `NEXT_PUBLIC_GITHUB_URL` | Yes | Link to your GitHub profile |
| `NEXT_PUBLIC_LINKEDIN_URL` | Yes | Link to your LinkedIn profile |
| `NEXT_PUBLIC_MAIL_URL` | Yes | `mailto:` link for your email address |
| `NEXT_PUBLIC_RESUME_URL` | Yes | Direct link to your resume PDF (Google Drive, Dropbox, etc.) |
| `NEXT_PUBLIC_CAL_URL` | Yes | Your scheduling link (Cal.com, Calendly, etc.) |
| `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` | No | PostHog project token for visitor analytics. Leave unset to disable analytics. |
| `NEXT_PUBLIC_POSTHOG_HOST` | No | PostHog ingestion host from project settings, such as `https://us.i.posthog.com`. |
| `ADMIN_PIN` | Production admin | Server-only PIN for `/admin`. Never prefix it with `NEXT_PUBLIC_`. |
| `ADMIN_API_SECRET` | Production admin | Same long random value configured on the backend. |

---

## Populating Your Knowledge Base

The AI can only answer questions it has data for. The richer your knowledge base, the better the answers.

Edit the file at `Backend/resume.md` (or whatever `KNOWLEDGE_BASE_FILE` is set to). Structure it using markdown headers — the ingestion script splits by `#`, `##`, and `###` headings, keeping each section as a semantically whole chunk.

**Example structure:**

```markdown
# Your Name

## About
Final-year CS student at XYZ University. Backend engineer focused on...

## Skills
- Languages: Python, TypeScript, Go
- Frameworks: FastAPI, Next.js, Django
- Infrastructure: AWS, Supabase, Docker

## Work Experience

### Software Engineer Intern — Acme Corp (Jan 2024 – May 2024)
Built a real-time notification pipeline using Kafka and Redis...

## Projects

### Project Vanni
IEEE-published NLP research on voice-based language learning...

## Education
B.Tech Computer Science, XYZ University (2022–2026)

## Contact
Email: you@example.com
```

After editing, re-run `python ingest.py` to publish a new version. The previous
version stays active until all new embeddings are stored successfully.

### Updating through `/admin`

The private admin page removes the need to edit Markdown for routine résumé
updates:

1. Open `/admin` and enter your PIN (`170330` is the local-development default).
2. Select a text-based PDF up to 5 MB.
3. Choose **Publish résumé**.

The backend extracts the PDF, creates embeddings, stores the original file in a
private Supabase Storage bucket, and atomically activates the new RAG version.
For production, configure `ADMIN_PIN` and the same long `ADMIN_API_SECRET` in
Vercel and Render. The PIN is never included in the browser bundle.

---

## Customizing the Frontend Design

The public site uses the Coastal Ink design system. The palette is centralized in CSS tokens; project stories are maintained in the reviewed portfolio content file.

### Identity & Links

Contact and profile URLs live in `Frontend/.env.local`; Naman-specific page copy and project records live in the frontend components and `portfolio/projects.json`:

```bash
NEXT_PUBLIC_NAME=Jane Doe
NEXT_PUBLIC_TITLE=Full-Stack Engineer · Open to Work
NEXT_PUBLIC_GITHUB_URL=https://github.com/janedoe
NEXT_PUBLIC_LINKEDIN_URL=https://linkedin.com/in/janedoe
NEXT_PUBLIC_MAIL_URL=mailto:jane@example.com
NEXT_PUBLIC_RESUME_URL=https://drive.google.com/...
NEXT_PUBLIC_CAL_URL=https://cal.com/janedoe/30min
```

---

### Color Palette

The public and admin screens use the same tokens in [`Frontend/src/app/globals.css`](Frontend/src/app/globals.css). The reference colors are cool mist `#F2F6F4`, ink `#1A2D32`, ocean teal `#285D62`, deep petrol `#0F1D22`, slate `#192A2F`, and sea glass `#A9D0C2`. Light mode is the default; the theme toggle exposes dark mode. Quip's source mark is [`Frontend/public/quip.svg`](Frontend/public/quip.svg), with matching app icons and favicon.

When changing the palette, update both light and dark CSS tokens, the fixed-color hero stage, and the Quip asset. Keep text and control states readable in both themes.

---

### Fonts

Fonts are loaded from Google Fonts in [`Frontend/src/app/layout.tsx`](Frontend/src/app/layout.tsx):

```ts
import { Inter, JetBrains_Mono } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });
```

To change the fonts:
1. Pick a font from [fonts.google.com](https://fonts.google.com).
2. Import it from `"next/font/google"` (e.g. `import { Geist } from "next/font/google"`).
3. Replace the variable assignment. The CSS variable names (`--font-inter`, `--font-mono`) are referenced in `tailwind.config.ts`, so either update those too or keep the variable names as-is.

---

### Starter Questions

The three landing-page questions are defined in [`Frontend/src/app/page.tsx`](Frontend/src/app/page.tsx) as `STARTER_QUESTIONS`. Selecting one sends it directly to Quip. The exploration prompts inside Quip Trail live in `QuipMascot.tsx`.

#### Follow-up pills

After each answer finishes, the UI shows up to 3 clickable follow-up questions under it. Clicking one sends it immediately. They are generated by a separate, lightweight call so the streamed answer stays clean:

1. When streaming ends, [`page.tsx`](Frontend/src/app/page.tsx) posts the last question, the answer, and the questions already asked to `/api/suggestions`.
2. [`Frontend/src/app/api/suggestions/route.ts`](Frontend/src/app/api/suggestions/route.ts) forwards it to the FastAPI `POST /suggestions` endpoint in [`Backend/suggestions.py`](Backend/suggestions.py).
3. A small Groq model (`SUGGESTION_MODEL`) returns 3 short questions, grounded in the headings of your `knowledge_base.md` and deduplicated against earlier questions.

Any failure (timeout, bad JSON, backend down) returns an empty list, so the UI simply shows no pills. Guardrail-blocked and "no context" replies never get pills. The pills for the latest answer are kept in `sessionStorage` (`chatSuggestions`), so they survive a page refresh.

---

### AI Persona & Tone

The AI's personality lives in [`Backend/data/system_prompt.txt`](Backend/data/system_prompt.txt) — a plain text file completely separate from the Python code. Edit it and the next message sent to the API will use the new personality automatically, no server restart needed.

**Start by replacing the placeholders** at the top of the file with your own details:

| Placeholder | Replace with |
|---|---|
| `[FIRST_NAME]` | Your first name |
| `[LAST_NAME]` | Your last name |
| `[EMAIL_ADDRESS]` | Your contact email |
| `[PROJECT_1]`, `[PROJECT_2]` | Names of your notable projects |
| `[KEY_TECH_1]`, `[KEY_TECH_2]` | Your primary tech stack |
| `[UNIVERSITY/COMPANY]`, `[MAJOR_PROJECT]` | Your background details |

Key behaviors to customize beyond the placeholders:
- **Tone and style** — adjust the opening instructions about vocabulary and formality
- **Pronouns** — update "he/him" to your preferred pronouns throughout the file
- **Escalation** — update the CTA wording and make sure `[EMAIL_ADDRESS]` is set
- **Topics to deflect** — define what the AI should and shouldn't discuss

> **Production privacy:** If you don't want the system prompt committed to your public repo, set the `CUSTOM_SYSTEM_PROMPT` environment variable in your production environment instead. When this variable is set, it fully overrides the file and no file read occurs. The full list of backend env vars (including `CUSTOM_SYSTEM_PROMPT`) is in [`Backend/.env.example`](Backend/.env.example).

If you ever want to store the file somewhere else, point `SYSTEM_PROMPT_FILE` in `Backend/.env` to the new path (relative to the `Backend/` directory). If the file is missing at startup, the backend falls back to a generic `"You are a helpful AI assistant."` default and logs a warning.

---

### Switching the LLM Model

The model is set in `Backend/main.py`:

```python
model="meta-llama/llama-4-scout-17b-16e-instruct"
```

Groq supports multiple models. See the full list at [console.groq.com/docs/models](https://console.groq.com/docs/models). Faster models reduce latency; larger models improve reasoning quality.

---

## Deployment

### Frontend → Vercel

1. Push your fork to GitHub.
2. Import the repo at [vercel.com/new](https://vercel.com/new).
3. Set the **Root Directory** to `Frontend`.
4. Add all `NEXT_PUBLIC_*` variables, `BACKEND_URL`, `ADMIN_PIN`, and
   `ADMIN_API_SECRET` in the Vercel Environment Variables UI.
5. Deploy.

To enable PostHog, add both `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` and `NEXT_PUBLIC_POSTHOG_HOST` in Vercel and redeploy. The site tracks page views, project opens, guide opens, and question submissions. Custom events do not include question text; session recordings include public chat messages and typed questions. The admin area is excluded from recordings. Automatic click capture remains disabled. Check PostHog Activity and Session Replay after visiting the deployed site.

### Backend → Render (or Railway)

1. Create a new **Web Service** and connect the GitHub repo.
2. Set the **Root Directory** to `Backend`.
3. Set the **Start Command** to:
   ```
   uvicorn main:app --host 0.0.0.0 --port $PORT
   ```
4. Add all backend environment variables, including the same
   `ADMIN_API_SECRET` used by Vercel (`EMBEDDING_PROVIDER=local` is the right
   choice on a 512MB instance).
5. Deploy. Copy the public URL (e.g. `https://your-service.onrender.com`) and set it as `BACKEND_URL` in your Vercel project, then redeploy the frontend.

> **Memory:** Keep `EMBEDDING_PROVIDER=local`. The FastEmbed/ONNX path is what makes the 512MB Render plan work. The old `sentence-transformers` + PyTorch stack uses well over 512MB and will crash the instance.
>
> **CORS:** After deploying the frontend, update `FRONTEND_URL` in your backend variables to your Vercel production URL (e.g. `https://your-portfolio.vercel.app`). Redeploy the backend.
>
> **Cold starts:** Render's free plan spins the service down after idle time. The first request after that can take 30–60s. The Vercel `/api/chat` route is allowed 120s so it can wait.

### Public MCP tools

The FastAPI backend also serves a Streamable HTTP MCP endpoint at `https://<your-backend>/mcp`. MCP clients can connect to this URL without a visitor login. The seven tools are `search_resume`, `list_projects`, `get_project`, `get_resume_link`, `get_booking_link`, `get_available_slots`, and `book_call`. Only published project facts and active résumé matches are exposed. `book_call` creates a real booking for the single configured Cal.com event, so the client should obtain the visitor's confirmation before calling it.

Set `PUBLIC_RESUME_URL` and `PUBLIC_CAL_URL` on the backend to the same public URLs used by the frontend. For scheduling tools, also set a server-only `CAL_API_KEY` and the numeric `CAL_EVENT_TYPE_ID` for your public call event. Set `FASTAPI_PUBLIC_URL` to the backend's public origin (without `/mcp`) when deploying. The Cal.com key stays on the backend and is never returned by a tool.

To inspect the tools locally, start the backend and run `fastmcp list http://127.0.0.1:8000/mcp`. The scheduling tools require the Cal.com settings above; the other tools can run independently.

### Search visibility for namangupta.app

The frontend generates canonical URLs, a sitemap, robots rules, social previews, and structured data using `https://www.namangupta.app` as the public origin. If the primary domain changes, update `SITE_URL` in `Frontend/src/lib/seo.ts` and redirect the old domain to the new one.

After deploying the SEO changes:

1. Confirm `https://www.namangupta.app/robots.txt` and `https://www.namangupta.app/sitemap.xml` are public, and inspect the home page's canonical URL.
2. Verify the domain in [Google Search Console](https://search.google.com/search-console/about), submit `/sitemap.xml`, and use URL Inspection to request indexing for the home page and project pages.
3. Add the site in [Bing Webmaster Tools](https://www.bing.com/webmasters/) and submit the same sitemap.
4. Keep the portfolio URL on the GitHub and LinkedIn profiles and link to the case studies when sharing those projects. Monitor impressions for the name and project queries in Search Console.

Search engines and AI search products decide independently when to crawl, index, and show a page. The site allows `OAI-SearchBot` to crawl public pages, but inclusion and ranking cannot be guaranteed.

---

## Project Structure

```
AI_Resume/
│
├── Backend/
│   ├── data/
│   │   └── system_prompt.txt    # ← YOUR PERSONA: edit to change the AI's tone & identity
│   ├── .env.example         # template for backend env vars
│   ├── config.py            # loads and validates env vars
│   ├── database.py          # Supabase client — insert & vector search
│   ├── embeddings.py        # embeddings singleton — FastEmbed MiniLM or HuggingFace API
│   ├── ingest.py            # one-shot script to populate Supabase
│   ├── resume_ingestion.py  # PDF extraction, chunking, embedding, publication
│   ├── main.py              # FastAPI app — chat + protected admin ingestion
│   ├── requirements.txt     # Python dependencies
│   ├── resume.md            # ← YOUR DATA: edit this with your resume content
│   └── supabase_setup.sql   # run once in Supabase SQL Editor to initialize the DB
│
└── Frontend/
    ├── .env.example         # template for frontend env vars
    ├── tailwind.config.ts   # Tailwind theme (colors map to CSS vars)
    ├── package.json
    └── src/
        ├── app/
        │   ├── admin/             # private résumé publishing interface
        │   ├── api/
        │   │   ├── admin/         # PIN session + protected upload proxy
        │   │   └── chat/          # guardrails + proxy to FastAPI
        │   ├── globals.css        # ← DESIGN: color tokens and interaction styles
        │   ├── layout.tsx         # ← DESIGN: fonts, ThemeProvider
        │   └── page.tsx           # ← DESIGN: suggestion chips, hero text, chat layout
        └── components/
            ├── BookACallButton.tsx   # floating CTA (uses NEXT_PUBLIC_CAL_URL)
            ├── ThemeToggle.tsx       # light/dark toggle button
            └── chat/
                ├── BottomBar.tsx     # input field + resume link
                └── MessageList.tsx   # chat bubbles, typewriter effect, typing indicator
```

---

## License

MIT — fork freely, ship your own version.
