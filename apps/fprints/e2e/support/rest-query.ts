// Turns the part of PostgREST's query language that the app uses into SQL.

export const ident = (name: string) => `"${name.replaceAll('"', '""')}"`;
export const literal = (value: string) => `'${value.replaceAll("'", "''")}'`;

const RESERVED = new Set(["select", "order", "limit", "offset", "columns"]);
// The one embed the app asks for: how many blueprints a collection has.
const COUNT_EMBED = "blueprint_count:collection_blueprints(count)";
const COUNT_SQL = `(select json_build_array(json_build_object('count', count(*)))
  from public.collection_blueprints c where c.collection_id = t.id) as blueprint_count`;

const list = (value: string) => {
  // PostgREST refuses a list without its parentheses.
  if (!/^\(.*\)$/su.test(value)) {
    throw new Error(`failed to parse filter (in.${value})`);
  }
  const items = value.slice(1, -1).split(",");
  return items.map((item) => literal(item.replaceAll('"', ""))).join(", ");
};

const condition = (column: string, filter: string): string => {
  const dot = filter.indexOf(".");
  const operator = filter.slice(0, dot);
  const value = filter.slice(dot + 1);
  const name = `t.${ident(column)}`;
  switch (operator) {
    case "not": {
      return `not (${condition(column, value)})`;
    }
    case "eq": {
      return `${name} = ${literal(value)}`;
    }
    case "in": {
      return `${name} in (${list(value)})`;
    }
    case "cs": {
      return `${name} @> ${literal(value)}`;
    }
    case "wfts(english)": {
      return `${name} @@ websearch_to_tsquery('english', ${literal(value)})`;
    }
    default: {
      throw new Error(`The test backend has no operator "${operator}"`);
    }
  }
};

export const where = (params: URLSearchParams) => {
  const conditions = [...params]
    .filter(([key]) => !RESERVED.has(key))
    .map(([key, value]) => condition(key, value));
  return conditions.length > 0 ? ` where ${conditions.join(" and ")}` : "";
};

export const columns = (params: URLSearchParams) =>
  (params.get("select") ?? "*")
    .split(",")
    .map((column) => {
      if (column === "*") {
        return "t.*";
      }
      return column === COUNT_EMBED ? COUNT_SQL : `t.${ident(column)}`;
    })
    .join(", ");

export const page = (params: URLSearchParams) => {
  const [column = "", direction] = (params.get("order") ?? "").split(".");
  const order = column
    ? ` order by t.${ident(column)} ${direction === "desc" ? "desc" : "asc"}`
    : "";
  const limit = params.get("limit");
  const offset = Number(params.get("offset") ?? 0);
  return `${order}${limit ? ` limit ${Number(limit)}` : ""} offset ${offset}`;
};
