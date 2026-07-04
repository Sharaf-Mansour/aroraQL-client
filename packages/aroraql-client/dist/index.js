// AroraQL Client — a tiny, supabase-inspired fluent query client.
// Builds a JSON query payload and POSTs it to your AroraQL endpoint.
export class AroraQLError extends Error {
    status;
    constructor(message, status) {
        super(message);
        this.status = status;
        this.name = "AroraQLError";
    }
}
/** Safe env lookup — works in Bun/Node and is a no-op in browsers (pass `url` there). */
function envVar(name) {
    const env = globalThis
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
export function createClient(config = {}) {
    const url = config.url ??
        envVar("AroraQL_Api") ??
        envVar("ARORAQL_API");
    if (!url) {
        throw new AroraQLError("AroraQL: missing API url. Set the `AroraQL_Api` env variable or pass `createClient({ url })`.");
    }
    return new AroraQLClient(url, config);
}
export class AroraQLClient {
    url;
    config;
    constructor(url, config = {}) {
        this.url = url;
        this.config = config;
    }
    /** Start a query against a table. Pass your row type for full type safety. */
    from(table) {
        return new QueryBuilder(this, table);
    }
    /** @internal Sends the payload and unwraps `{ data, error }`. */
    async execute(payload) {
        const doFetch = this.config.fetch ?? globalThis.fetch;
        const res = await doFetch(this.url, {
            method: "POST",
            headers: { "content-type": "application/json", ...this.config.headers },
            body: JSON.stringify(payload),
        });
        const body = (await res.json().catch(() => null));
        if (!res.ok || !body || body.error) {
            throw new AroraQLError(body?.error ?? `AroraQL: request failed with status ${res.status}`, res.status);
        }
        return body.data ?? [];
    }
}
export class QueryBuilder {
    client;
    #query;
    constructor(client, table) {
        this.client = client;
        this.#query = { from: table, select: [], where: [], orderBy: [] };
    }
    select(...fields) {
        this.#query.select.push(...fields);
        return this;
    }
    where(field) {
        return new WhereBuilder(this, field);
    }
    orderBy(field) {
        return new OrderByBuilder(this, field);
    }
    take(count) {
        this.#query.take = count;
        return this;
    }
    /** @internal */
    _addWhere(condition) {
        this.#query.where.push(condition);
        return this;
    }
    /** @internal */
    _addOrderBy(order) {
        this.#query.orderBy.push(order);
        return this;
    }
    /** The raw JSON payload (no request is made). */
    build() {
        return structuredClone(this.#query);
    }
    /** Execute and return all matching rows. */
    async many() {
        return this.client.execute(this.build());
    }
    /** Execute and return the first row, or null when nothing matches. */
    async maybeSingle() {
        const payload = this.build();
        payload.take = 1;
        const rows = await this.client.execute(payload);
        return rows[0] ?? null;
    }
    /** Execute and return exactly one row — throws on 0 or 2+ matches. */
    async single() {
        const payload = this.build();
        payload.take = 2;
        const rows = await this.client.execute(payload);
        if (rows.length === 0)
            throw new AroraQLError("AroraQL: single() found no rows");
        if (rows.length > 1)
            throw new AroraQLError("AroraQL: single() found more than one row");
        return rows[0];
    }
}
export class WhereBuilder {
    query;
    field;
    constructor(query, field) {
        this.query = query;
        this.field = field;
    }
    #add(op, value) {
        return this.query._addWhere({ field: this.field, op, value });
    }
    eq(value) { return this.#add("=", value); }
    ne(value) { return this.#add("!=", value); }
    gt(value) { return this.#add(">", value); }
    gte(value) { return this.#add(">=", value); }
    lt(value) { return this.#add("<", value); }
    lte(value) { return this.#add("<=", value); }
    like(value) { return this.#add("like", value); }
}
export class OrderByBuilder {
    query;
    field;
    constructor(query, field) {
        this.query = query;
        this.field = field;
    }
    asc() {
        return this.query._addOrderBy({ field: this.field, dir: "asc" });
    }
    desc() {
        return this.query._addOrderBy({ field: this.field, dir: "desc" });
    }
}
//# sourceMappingURL=index.js.map