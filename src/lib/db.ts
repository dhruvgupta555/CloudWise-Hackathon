import { Pool } from "pg";
import crypto from "node:crypto";
import { runCloudWiseEstimate } from "./engine";
import { WORKLOAD_TEMPLATES } from "./templates";
import type { EstimateResult, SavedScenario, WorkloadInput } from "./types";

declare global {
  var __cloudwisePgPool: Pool | undefined;
  var __cloudwiseSchemaReady: Promise<void> | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

export function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not configured. Connect a free Neon or Supabase PostgreSQL database in environment variables.",
    );
  }

  if (!globalThis.__cloudwisePgPool) {
    const isLocal =
      connectionString.includes("localhost") || connectionString.includes("127.0.0.1");
    globalThis.__cloudwisePgPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
    });
  }

  return globalThis.__cloudwisePgPool;
}

async function initSchemaAndSeed(): Promise<void> {
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS scenarios (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      workload JSONB NOT NULL,
      estimate JSONB NOT NULL,
      created_by TEXT NOT NULL DEFAULT 'guest',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_scenarios_created_at
      ON scenarios (created_at DESC);
  `);

  // Seed two representative scenarios on an empty database so share & compare work immediately
  const countRes = await pool.query<{ count: string }>("SELECT COUNT(*)::text AS count FROM scenarios");
  const existingCount = Number.parseInt(countRes.rows[0]?.count ?? "0", 10);
  if (existingCount === 0) {
    const seeds = [
      {
        id: "abes-college-erp",
        title: "ABES College ERP Portal",
        description: "Baseline campus LMS and attendance workload with data residency requirement.",
        workload: WORKLOAD_TEMPLATES[0].workload,
      },
      {
        id: "campus-food-delivery",
        title: "CampusBites Food Delivery",
        description: "High-variance lunch and dinner spike curve demonstrating elastic savings.",
        workload: WORKLOAD_TEMPLATES[1].workload,
      },
    ];

    for (const s of seeds) {
      const estimate = runCloudWiseEstimate(s.workload);
      await pool.query(
        `INSERT INTO scenarios (id, title, description, workload, estimate, created_by)
         VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6)
         ON CONFLICT (id) DO NOTHING`,
        [
          s.id,
          s.title,
          s.description,
          JSON.stringify(s.workload),
          JSON.stringify(estimate),
          "seed@abes.edu",
        ],
      );
    }
  }
}

export async function ensureDatabase(): Promise<Pool> {
  const pool = getPool();
  if (!globalThis.__cloudwiseSchemaReady) {
    globalThis.__cloudwiseSchemaReady = initSchemaAndSeed().catch((err) => {
      globalThis.__cloudwiseSchemaReady = undefined;
      throw err;
    });
  }
  await globalThis.__cloudwiseSchemaReady;
  return pool;
}

interface ScenarioRow {
  id: string;
  title: string;
  description: string;
  workload: WorkloadInput;
  estimate: EstimateResult;
  created_by: string;
  created_at: Date | string;
}

function mapRow(row: ScenarioRow): SavedScenario {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    workload: row.workload,
    estimate: row.estimate,
    createdBy: row.created_by,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

export async function listScenarios(): Promise<SavedScenario[]> {
  const pool = await ensureDatabase();
  const res = await pool.query<ScenarioRow>(
    `SELECT id, title, description, workload, estimate, created_by, created_at
     FROM scenarios
     ORDER BY created_at DESC
     LIMIT 100`,
  );
  return res.rows.map(mapRow);
}

export async function getScenarioById(id: string): Promise<SavedScenario | null> {
  const pool = await ensureDatabase();
  const res = await pool.query<ScenarioRow>(
    `SELECT id, title, description, workload, estimate, created_by, created_at
     FROM scenarios
     WHERE id = $1
     LIMIT 1`,
    [id],
  );
  return res.rows[0] ? mapRow(res.rows[0]) : null;
}

function makeScenarioId(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  const suffix = crypto.randomBytes(3).toString("hex");
  return slug ? `${slug}-${suffix}` : `scn-${suffix}`;
}

export async function createScenario(params: {
  title: string;
  description?: string;
  workload: WorkloadInput;
  estimate: EstimateResult;
  createdBy?: string;
}): Promise<SavedScenario> {
  const pool = await ensureDatabase();
  const id = makeScenarioId(params.title);
  const res = await pool.query<ScenarioRow>(
    `INSERT INTO scenarios (id, title, description, workload, estimate, created_by)
     VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6)
     RETURNING id, title, description, workload, estimate, created_by, created_at`,
    [
      id,
      params.title,
      params.description ?? "",
      JSON.stringify(params.workload),
      JSON.stringify(params.estimate),
      params.createdBy ?? "guest",
    ],
  );
  return mapRow(res.rows[0]);
}

export async function deleteScenarioById(id: string): Promise<boolean> {
  const pool = await ensureDatabase();
  const res = await pool.query("DELETE FROM scenarios WHERE id = $1", [id]);
  return (res.rowCount ?? 0) > 0;
}
