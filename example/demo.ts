import { createClient } from "aroraql-client";

// Your frontend row type — results are mapped to it, fully typed.
type Employee = {
  Id: number;
  Name: string;
  Age: number;
  Country: string;
  Department: { Name: string };
};

// Reads the endpoint from the AroraQL_Api env variable (see .env)
const arora = createClient();

// 1) Just build the JSON (no request)
const payload = arora
  .from<Employee>("Employees")
  .select("Id", "Name", "Department.Name")
  .where("Age").gt(18)
  .where("Country").eq("Egypt")
  .orderBy("Name").asc()
  .take(50)
  .build();

console.log("payload:", JSON.stringify(payload, null, 2));

// 2) .many() -> Employee[]
const adults = await arora
  .from<Employee>("Employees")
  .select("Id", "Name", "Department.Name")
  .where("Age").gt(18)
  .where("Country").eq("Egypt")
  .orderBy("Name").asc()
  .take(50)
  .many();

console.log("many():", adults);

// 3) .maybeSingle() -> Employee | null
const maybeMona = await arora
  .from<Employee>("Employees")
  .where("Name").eq("Mona")
  .maybeSingle();

console.log("maybeSingle():", maybeMona);

const nobody = await arora
  .from<Employee>("Employees")
  .where("Name").eq("Nobody")
  .maybeSingle();

console.log("maybeSingle() no match:", nobody);

// 4) .single() -> Employee (throws unless exactly one row)
const sara = await arora
  .from<Employee>("Employees")
  .where("Id").eq(4)
  .single();

console.log("single():", sara);
