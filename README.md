# CloudWise — ABES Cloud Service-Model & Cost Advisor

## 1. Project Overview
- **Project Name:** CloudWise
- **Student Name:** Dhruv Gupta
- **University Roll Number:** `2500320100455`
- **Section:** CSE 1
- **Problem Chosen:** Problem 2 — CloudWise (Fundamental Cloud Computing, `25VA302`)
- **Summary (≤ 15 words):** Advisor recommending cloud models, comparing ABES Cloud costs, and simulating 24-hour elastic scaling.

---

## 2. System Parameters
All system parameters and the fictional **ABES Cloud** rate card live in a **single config file**: [`src/config/system.ts`](src/config/system.ts).

| Parameter | Value | Config Key |
| --- | --- | --- |
| Target utilisation | `70%` per instance | `SYSTEM_PARAMETERS.targetUtilisation` (`0.7`) |
| Minimum instances | `1`, at every hour | `SYSTEM_PARAMETERS.minInstances` (`1`) |
| Scale-up delay | `1 hour` (new instance serves traffic next hour) | `SYSTEM_PARAMETERS.scaleUpDelayHours` (`1`) |
| Billing period | `30 days` (`720 hours`) | `SYSTEM_PARAMETERS.hoursPerMonth` (`720`) |
| On-premise amortization | `36 months` | `SYSTEM_PARAMETERS.onPremAmortizationMonths` (`36`) |
| Reserved IaaS discount | `40% off` for all 720 hours | `SYSTEM_PARAMETERS.reservedDiscount` (`0.4`) |

Formula:
```text
instances_needed(h) = max(minInstances, ceil(req_per_s(h) / (instance_capacity * targetUtilisation)))
```

---

## 3. Technical Architecture

![CloudWise Architecture Diagram](docs/architecture.png)

Source SVG: [`docs/architecture.svg`](docs/architecture.svg) · PNG: [`docs/architecture.png`](docs/architecture.png)

| Layer | Technology | Where It Runs | Service Model | Why Chosen |
| --- | --- | --- | --- | --- |
| **Frontend (UI)** | Next.js App Router, React, TypeScript, Tailwind CSS, Recharts, jsPDF | Vercel Hobby (Edge/CDN + SSR) | **PaaS** | Zero-config builds, HTTPS CDN, automatic preview & production deploys |
| **Backend (API)** | Next.js Route Handlers (Node.js runtime, Zod validation, HMAC cookies) | Vercel Serverless Functions | **PaaS** | Stateless, scales to zero when idle, zero server patching |
| **Database** | PostgreSQL (`pg` pool, JSONB scenarios, auto-schema init) | Neon Free or Supabase Free | **PaaS (DBaaS)** | Persistent cloud storage across redeploys; free forever / no card |
| **Object Storage** | Not required (PDF reports generated client-side via `jspdf`) | Client Browser | — | Keeps deployment zero-cost and completely stateless |
| **Source & CI/CD** | Public Git repository linked to Vercel | GitHub | **SaaS** | Version control, commit history tracking, auto-deploy on push |
| **AI Bonus (Optional)** | Hugging Face Router API (with built-in deterministic NLP fallback) | Hugging Face Inference API | **SaaS** | Card-free natural-language workload parsing |

All application routes are **stateless**: no user sessions, scenarios, or files are kept in server memory or local disk. Evaluator auth uses HMAC-SHA256 signed HTTP-only cookies.

---

## 4. Proof of Zero Cost
Free-tier services used in this project:
- **Vercel Hobby (Free):** Personal non-commercial hosting, serverless functions, and HTTPS CDN.
- **Neon Free / Supabase Free (PostgreSQL):** Managed cloud database for saved scenarios.
- **GitHub Free:** Public repository and commit tracking.
- **Hugging Face Free Inference API (optional):** Only activated if `HF_API_TOKEN` is supplied; otherwise uses built-in deterministic NLP rules.

> **Confirmation:** **No credit or debit card was entered, and no paid or pay-as-you-go plan was started on any platform.** All ABES Cloud prices inside CloudWise are simulated only.

---

## 5. Scaling to 800 Users
If all **800 CSE students** open CloudWise simultaneously:
1. **What handles it smoothly:** Static UI bundles, charts, PDF export, and client-side live previews run in each student's browser off Vercel's CDN with minimal origin load. Pure computation endpoints (`POST /api/estimate`) are stateless and scale horizontally across concurrent serverless function invocations.
2. **What fails first:** The **free-tier PostgreSQL database connection pool** (Neon/Supabase free tier has strict concurrent connection limits and cold-start wake latency after 5 min idle). Heavy simultaneous writes/reads to `/api/scenarios` or `/scenario/[id]` will queue or hit connection/rate limits first, followed by Vercel Hobby function concurrency/CPU quotas.
3. **How elasticity handles it:**
   - Enable **PgBouncer / pooled connection strings** (built into Neon `-pooler` and Supabase Transaction Pooler) so hundreds of short-lived serverless instances share a small pool of DB connections.
   - Serverless auto-scaling spins up parallel Node.js instances for burst traffic and **scales back to zero** when idle.
   - Add HTTP cache headers (`s-maxage`, `stale-while-revalidate`) for immutable scenario snapshots (`/scenario/[id]`) so repeated views hit the CDN instead of PostgreSQL.
   - Upgrade to higher-tier horizontal scaling or read replicas in real production workloads (illustrated directly inside CloudWise's own 24-hour elasticity simulator!).

---

## 6. Setup and API

### Run Locally
```bash
git clone https://github.com/dhruvgupta555/CloudWise-Hackathon.git
cd CloudWise-Hackathon
npm install
cp .env.example .env.local
# Add DATABASE_URL from Neon Free or Supabase Free inside .env.local
npm run dev
```

Verify the calculation engine unit checks:
```bash
npx tsx scripts/verify-engine.ts
```

### Environment Variables (from `.env.example`)
| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (Neon Free or Supabase Free) |
| `ROLL_NO` | University roll number returned by `GET /health` |
| `COMMIT_SHA` | Optional override for commit hash in `GET /health` (auto-detected on Vercel/Git) |
| `AUTH_SECRET` | Random 32+ character secret used to sign evaluator session cookies |
| `EVALUATOR_EMAIL` | Evaluator demo login email (default `evaluator@abes.edu`) |
| `EVALUATOR_PASSWORD` | Evaluator demo login password (default `CloudWise@2026`) |
| `HF_API_TOKEN` | Optional card-free Hugging Face API token for AI workload parser |
| `HF_MODEL` | Optional Hugging Face model name (default `Qwen/Qwen2.5-7B-Instruct`) |

### API Endpoints
| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Returns `{ "roll_no": "2500320100455", "problem": 2, "commit": "<short-sha>" }` |
| `POST` | `/api/estimate` | Accepts workload JSON, returns full cost breakdown, elasticity simulation, mixed plan, break-even analysis, and recommendation JSON |
| `GET` | `/api/scenarios` | Lists saved scenarios from PostgreSQL (auto-seeds 2 samples if DB is empty) |
| `POST` | `/api/scenarios` | Saves a workload + computed estimate in PostgreSQL and returns shareable `/scenario/{id}` |
| `GET` | `/api/scenarios/[id]` | Fetches a single saved scenario by ID |
| `DELETE` | `/api/scenarios/[id]` | Deletes a saved scenario by ID |
| `POST` | `/api/parse-workload` | Parses plain-English workload description into structured JSON (Hugging Face API or built-in NLP fallback) |
| `POST` | `/api/auth/login` | Authenticates evaluator demo account and sets HMAC-signed HttpOnly cookie |
| `POST` | `/api/auth/logout` | Clears evaluator session cookie |
| `GET` | `/api/auth/me` | Returns current signed-in evaluator status |

#### Example `POST /api/estimate` Request
```bash
curl -X POST http://localhost:3000/api/estimate \
  -H "Content-Type: application/json" \
  -d '{
    "name": "CampusBites Food Delivery",
    "users": 350,
    "trafficCurve": [30,18,12,10,12,20,35,65,90,110,165,280,460,420,210,130,120,175,340,520,490,310,150,70],
    "storageGb": 600,
    "dataOutGb": 1400,
    "needsOsControl": false,
    "dataMustStayOnCampus": false
  }'
```

---

## 7. Important Links
- **Live Demo (Frontend):** https://cloud-wise-hackathon-three.vercel.app
- **Health Endpoint:** https://cloud-wise-hackathon-three.vercel.app/health
- **Public GitHub Repository:** https://github.com/dhruvgupta555/CloudWise-Hackathon
- **Architecture Diagram (PNG):** https://github.com/dhruvgupta555/CloudWise-Hackathon/blob/main/docs/architecture.png
- **Demo Video (2–3 min):** https://drive.google.com/file/d/1mxf6gYrMZuZc2ZAyBFJVheelkoDYHwSD/view?usp=sharing

### Test Login for Evaluators
- **URL:** `/login`
- **Email:** `evaluator@abes.edu`
- **Password:** `CloudWise@2026`

*(Core features including the advisor, `/api/estimate`, `/scenario/[id]`, and `/how-we-decide` are also directly accessible without login.)*

---

## 8. Declaration
This submission for **Problem 2 — CloudWise** (`25VA302`) is my own individual work completed for the Cloud Hackathon 2026 by **Dhruv Gupta (`2500320100455`, CSE 1)**, and I can explain every file and design decision during the viva.

- **AI tools used and what for:** Google Antigravity AI assistant — used for scaffolding the Next.js codebase, implementing the ABES Cloud pricing/elasticity simulation engine, building interactive Recharts visualizations, creating the SVG/PNG architecture diagram, drafting the README documentation, and assembling/narrating the demo video walkthrough from live app captures. All requirements, formulas, and code were reviewed and verified.
