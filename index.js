class QueryBuilder {
  #query = {
    from: null,
    select: [],
    where: [],
    orderBy: [],
  };

  from(table) {
    this.#query.from = table;
    return this;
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

  // internal helpers (private fields aren't accessible from other classes)
  _addWhere(condition) {
    this.#query.where.push(condition);
    return this;
  }

  _addOrderBy(order) {
    this.#query.orderBy.push(order);
    return this;
  }

  build() {
    return structuredClone(this.#query);
  }
}

class WhereBuilder {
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

class OrderByBuilder {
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

const db = new QueryBuilder();

const query = db
  .from("Employees")
  .select("Id", "Name", "Department.Name")
  .where("Age").gt(18)
  .where("Country").eq("Egypt")
  .orderBy("Name").asc()
  .take(50)
  .build();

console.log(JSON.stringify(query, null, 2));
