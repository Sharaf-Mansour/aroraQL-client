// AroraQL Client — a tiny, supabase-inspired fluent query client.
// Builds a JSON query payload and POSTs it to your AroraQL endpoint.

export type Operator = "=" | "!=" | ">" | ">=" | "<" | "<=" | "like";
export type SortDir = "asc" | "desc";

export interface WhereCondition {
  field: string;
  op: Operator;
  value: unknown;
}

export interface OrderByClause {
  field: string;
  dir: SortDir;
}

/** The JSON shape sent to the backend. */
export interface QueryPayload {
  from: string;
  select: string[];
  where: WhereCondition[];
  orderBy: OrderByClause[];
  take?: number;
}

export interface AroraQLConfig {
  /** Endpoint url. Falls back to the `AroraQL_Api` env variable. */
  url?: string;
  /** Extra headers (e.g. auth) sent with every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (useful for tests). */
  fetch?: typeof globalThis.fetch;
}

export class AroraQLError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "AroraQLError";
  }
}

type Row = Record<string, unknown>;
/** keyof T with autocomplete, but still allows dotted paths like "Department.Name". */
type Field<T> = Extract<keyof T, string> | (string & {});
/** Value type for a field: exact type when K is a key of T, unknown for dotted paths. */
type FieldValue<T, K> = K extends keyof T ? T[K] : unknown;

/** Safe env lookup — works in Bun/Node and is a no-op in browsers (pass `url` there). */
function envVar(name: string): string | undefined {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env;
  return env?.[name];
}

/**
 * Create a client. Reads the endpoint from `AroraQL_Api` when no url is given.
 *
 * ```ts
 * const arora = createClient(); // uses process.env.AroraQL_Api
 * const rows = await arora.from<Employee>("Employees").where("Age").gt(18).many();
 * ```
 */
export function createClient(config: AroraQLConfig = {}): AroraQLClient {
  const url =
    config.url ??
    envVar("AroraQL_Api") ??
    envVar("ARORAQL_API");
  if (!url) {
    throw new AroraQLError(
      "AroraQL: missing API url. Set the `AroraQL_Api` env variable or pass `createClient({ url })`."
    );
  }
  return new AroraQLClient(url, config);
}

export class AroraQLClient {
  constructor(
    readonly url: string,
    private readonly config: AroraQLConfig = {}
  ) {}

  /** Start a query against a table. Pass your row type for full type safety. */
  from<T extends Row = Row>(table: string): QueryBuilder<T> {
    return new QueryBuilder<T>(this, table);
  }

  /** @internal Sends the payload and unwraps `{ data, error }`. */
  async execute<T>(payload: QueryPayload): Promise<T[]> {
    const doFetch = this.config.fetch ?? globalThis.fetch;
    const res = await doFetch(this.url, {
      method: "POST",
      headers: { "content-type": "application/json", ...this.config.headers },
      body: JSON.stringify(payload),
    });

    const body = (await res.json().catch(() => null)) as
      | { data?: T[]; error?: string }
      | null;

    if (!res.ok || !body || body.error) {
      throw new AroraQLError(
        body?.error ?? `AroraQL: request failed with status ${res.status}`,
        res.status
      );
    }
    return body.data ?? [];
  }
}

export class QueryBuilder<T extends Row> {
  #query: QueryPayload;

  constructor(private readonly client: AroraQLClient, table: string) {
    this.#query = { from: table, select: [], where: [], orderBy: [] };
  }

  select(...fields: Field<T>[]): this {
    this.#query.select.push(...fields);
    return this;
  }

  where<K extends Field<T>>(field: K): WhereBuilder<T, K> {
    return new WhereBuilder(this, field);
  }

  orderBy(field: Field<T>): OrderByBuilder<T> {
    return new OrderByBuilder(this, field);
  }

  take(count: number): this {
    this.#query.take = count;
    return this;
  }

  /** @internal */
  _addWhere(condition: WhereCondition): this {
    this.#query.where.push(condition);
    return this;
  }

  /** @internal */
  _addOrderBy(order: OrderByClause): this {
    this.#query.orderBy.push(order);
    return this;
  }

  /** The raw JSON payload (no request is made). */
  build(): QueryPayload {
    return structuredClone(this.#query);
  }

  /** Execute and return all matching rows. */
  async many(): Promise<T[]> {
    return this.client.execute<T>(this.build());
  }

  /** Execute and return the first row, or null when nothing matches. */
  async maybeSingle(): Promise<T | null> {
    const payload = this.build();
    payload.take = 1;
    const rows = await this.client.execute<T>(payload);
    return rows[0] ?? null;
  }

  /** Execute and return exactly one row — throws on 0 or 2+ matches. */
  async single(): Promise<T> {
    const payload = this.build();
    payload.take = 2;
    const rows = await this.client.execute<T>(payload);
    if (rows.length === 0) throw new AroraQLError("AroraQL: single() found no rows");
    if (rows.length > 1) throw new AroraQLError("AroraQL: single() found more than one row");
    return rows[0]!;
  }
}

export class WhereBuilder<T extends Row, K extends Field<T>> {
  constructor(
    private readonly query: QueryBuilder<T>,
    private readonly field: K
  ) {}

  #add(op: Operator, value: unknown): QueryBuilder<T> {
    return this.query._addWhere({ field: this.field, op, value });
  }

  eq(value: FieldValue<T, K>) { return this.#add("=", value); }
  ne(value: FieldValue<T, K>) { return this.#add("!=", value); }
  gt(value: FieldValue<T, K>) { return this.#add(">", value); }
  gte(value: FieldValue<T, K>) { return this.#add(">=", value); }
  lt(value: FieldValue<T, K>) { return this.#add("<", value); }
  lte(value: FieldValue<T, K>) { return this.#add("<=", value); }
  like(value: string) { return this.#add("like", value); }
}

export class OrderByBuilder<T extends Row> {
  constructor(
    private readonly query: QueryBuilder<T>,
    private readonly field: Field<T>
  ) {}

  asc(): QueryBuilder<T> {
    return this.query._addOrderBy({ field: this.field, dir: "asc" });
  }

  desc(): QueryBuilder<T> {
    return this.query._addOrderBy({ field: this.field, dir: "desc" });
  }
}
