// AroraQL server — a straightforward POST endpoint that maps the
// JSON query payload onto a data source (in-memory demo tables here;
// swap `runQuery` internals for a real DB later).

/// <reference types="@types/bun" />

import type {
  QueryPayload,
  WhereCondition,
  OrderByClause,
} from "aroraql-client";

type Row = Record<string, unknown>;

// ---- demo "database" -------------------------------------------------------

const tables: Record<string, Row[]> = {
  Employees: [
    {
      Id: 1,
      Name: "Adam",
      Age: 31,
      Country: "Egypt",
      Department: { Name: "Engineering" },
    },
    {
      Id: 2,
      Name: "Mona",
      Age: 26,
      Country: "Egypt",
      Department: { Name: "Design" },
    },
    {
      Id: 3,
      Name: "Youssef",
      Age: 17,
      Country: "Egypt",
      Department: { Name: "Engineering" },
    },
    {
      Id: 4,
      Name: "Sara",
      Age: 41,
      Country: "UAE",
      Department: { Name: "HR" },
    },
    {
      Id: 5,
      Name: "Khaled",
      Age: 35,
      Country: "Egypt",
      Department: { Name: "Engineering" },
    },
    {
      Id: 6,
      Name: "Laila",
      Age: 22,
      Country: "KSA",
      Department: { Name: "Design" },
    },
  ],
};

// ---- query engine ----------------------------------------------------------

/** Resolve dotted paths like "Department.Name". */
function get(row: unknown, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>(
      (obj, key) => (obj == null ? undefined : (obj as Row)[key]),
      row,
    );
}

function matches(row: Row, { field, op, value }: WhereCondition): boolean {
  const v = get(row, field);
  switch (op) {
    case "=":
      return v === value;
    case "!=":
      return v !== value;
    case ">":
      return (v as never) > (value as never);
    case ">=":
      return (v as never) >= (value as never);
    case "<":
      return (v as never) < (value as never);
    case "<=":
      return (v as never) <= (value as never);
    case "like": {
      // SQL LIKE: % = any chars, _ = one char (case-insensitive)
      const pattern = String(value)
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        .replace(/%/g, ".*")
        .replace(/_/g, ".");
      return new RegExp(`^${pattern}$`, "i").test(String(v));
    }
    default:
      throw new Error(`Unsupported operator: ${op}`);
  }
}

function compare(a: Row, b: Row, orderBy: OrderByClause[]): number {
  for (const { field, dir } of orderBy) {
    const av = get(a, field) as never;
    const bv = get(b, field) as never;
    if (av === bv) continue;
    const result = av < bv ? -1 : 1;
    return dir === "desc" ? -result : result;
  }
  return 0;
}

function project(row: Row, select: string[]): Row {
  if (select.length === 0) return row;
  const out: Row = {};
  for (const field of select) out[field] = get(row, field);
  return out;
}

function runQuery(payload: QueryPayload): Row[] {
  const { from, select = [], where = [], orderBy = [], take } = payload;
  if (!from || typeof from !== "string")
    throw new Error("Query is missing 'from'");

  const table = tables[from];
  if (!table) throw new Error(`Unknown table: ${from}`);

  let rows = table.filter((row) => where.every((cond) => matches(row, cond)));
  if (orderBy.length > 0)
    rows = rows.toSorted((a, b) => compare(a, b, orderBy));
  if (typeof take === "number") rows = rows.slice(0, take);
  return rows.map((row) => project(row, select));
}

// ---- http ------------------------------------------------------------------

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, authorization",
};

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3123),
  async fetch(req) {
    const url = new URL(req.url);

    if (req.method === "OPTIONS")
      return new Response(null, { status: 204, headers: cors });

    if (req.method === "POST" && url.pathname === "/query") {
      try {
        const payload = (await req.json()) as QueryPayload;
        return Response.json({ data: runQuery(payload) }, { headers: cors });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Bad request";
        return Response.json(
          { error: message },
          { status: 400, headers: cors },
        );
      }
    }

    return Response.json(
      { error: "Not found" },
      { status: 404, headers: cors },
    );
  },
});

console.log(
  `AroraQL server listening on http://localhost:${server.port}/query`,
);
