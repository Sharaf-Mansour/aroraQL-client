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
export declare class AroraQLError extends Error {
    readonly status?: number | undefined;
    constructor(message: string, status?: number | undefined);
}
type Row = Record<string, unknown>;
/** keyof T with autocomplete, but still allows dotted paths like "Department.Name". */
type Field<T> = Extract<keyof T, string> | (string & {});
/** Value type for a field: exact type when K is a key of T, unknown for dotted paths. */
type FieldValue<T, K> = K extends keyof T ? T[K] : unknown;
/**
 * Create a client. Reads the endpoint from `AroraQL_Api` when no url is given.
 *
 * ```ts
 * const arora = createClient(); // uses process.env.AroraQL_Api
 * const rows = await arora.from<Employee>("Employees").where("Age").gt(18).many();
 * ```
 */
export declare function createClient(config?: AroraQLConfig): AroraQLClient;
export declare class AroraQLClient {
    readonly url: string;
    private readonly config;
    constructor(url: string, config?: AroraQLConfig);
    /** Start a query against a table. Pass your row type for full type safety. */
    from<T extends Row = Row>(table: string): QueryBuilder<T>;
    /** @internal Sends the payload and unwraps `{ data, error }`. */
    execute<T>(payload: QueryPayload): Promise<T[]>;
}
export declare class QueryBuilder<T extends Row> {
    #private;
    private readonly client;
    constructor(client: AroraQLClient, table: string);
    select(...fields: Field<T>[]): this;
    where<K extends Field<T>>(field: K): WhereBuilder<T, K>;
    orderBy(field: Field<T>): OrderByBuilder<T>;
    take(count: number): this;
    /** @internal */
    _addWhere(condition: WhereCondition): this;
    /** @internal */
    _addOrderBy(order: OrderByClause): this;
    /** The raw JSON payload (no request is made). */
    build(): QueryPayload;
    /** Execute and return all matching rows. */
    many(): Promise<T[]>;
    /** Execute and return the first row, or null when nothing matches. */
    maybeSingle(): Promise<T | null>;
    /** Execute and return exactly one row — throws on 0 or 2+ matches. */
    single(): Promise<T>;
}
export declare class WhereBuilder<T extends Row, K extends Field<T>> {
    #private;
    private readonly query;
    private readonly field;
    constructor(query: QueryBuilder<T>, field: K);
    eq(value: FieldValue<T, K>): QueryBuilder<T>;
    ne(value: FieldValue<T, K>): QueryBuilder<T>;
    gt(value: FieldValue<T, K>): QueryBuilder<T>;
    gte(value: FieldValue<T, K>): QueryBuilder<T>;
    lt(value: FieldValue<T, K>): QueryBuilder<T>;
    lte(value: FieldValue<T, K>): QueryBuilder<T>;
    like(value: string): QueryBuilder<T>;
}
export declare class OrderByBuilder<T extends Row> {
    private readonly query;
    private readonly field;
    constructor(query: QueryBuilder<T>, field: Field<T>);
    asc(): QueryBuilder<T>;
    desc(): QueryBuilder<T>;
}
export {};
//# sourceMappingURL=index.d.ts.map