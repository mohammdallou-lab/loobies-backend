import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
export async function exportSchema(db, folder) {
  const columns = await db.query(
    `SELECT table_name,column_name,data_type,is_nullable,column_default FROM information_schema.columns WHERE table_schema='public' AND table_name<>'typeorm_migrations' ORDER BY table_name,ordinal_position`,
  );
  const keys = await db.query(
    `SELECT tc.table_name,kcu.column_name,tc.constraint_type FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON tc.constraint_name=kcu.constraint_name AND tc.constraint_schema=kcu.constraint_schema WHERE tc.table_schema='public' AND tc.constraint_type IN ('PRIMARY KEY','FOREIGN KEY') ORDER BY CASE WHEN tc.constraint_type='PRIMARY KEY' THEN 0 ELSE 1 END`,
  );
  const fks = await db.query(
    `SELECT tc.table_name,kcu.column_name,ccu.table_name AS parent,ccu.column_name AS target FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON tc.constraint_name=kcu.constraint_name AND tc.constraint_schema=kcu.constraint_schema JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name=tc.constraint_name AND ccu.constraint_schema=tc.constraint_schema WHERE tc.table_schema='public' AND tc.constraint_type='FOREIGN KEY' ORDER BY tc.table_name,kcu.column_name`,
  );
  const tables = [...new Set(columns.map((c) => c.table_name))];
  let erd = "erDiagram\n",
    md =
      "# Database schema\n\nGenerated from a migrated disposable PostgreSQL database. This is schema metadata only; it contains no user records. Monetary NUMERIC values cross the API as exact decimal strings.\n\nFull relationships are available in the [SVG ERD](database.erd.svg) and its [Mermaid source](database.erd.mmd).\n";
  for (const table of tables) {
    erd += `  ${table} {\n`;
    md += `\n## ${table}\n\n| Column | PostgreSQL type | Nullable | Key |\n| --- | --- | --- | --- |\n`;
    for (const c of columns.filter((c) => c.table_name === table)) {
      const tags = keys
        .filter(
          (k) => k.table_name === table && k.column_name === c.column_name,
        )
        .map((k) => (k.constraint_type === "PRIMARY KEY" ? "PK" : "FK"));
      erd += `    ${c.data_type.replaceAll(" ", "_")} ${c.column_name}${tags.length ? " " + tags.join(",") : ""}\n`;
      md += `| ${c.column_name} | ${c.data_type} | ${c.is_nullable} | ${tags.join(", ")} |\n`;
    }
    erd += "  }\n";
  }
  for (const fk of fks)
    erd += `  ${fk.parent} ||--o{ ${fk.table_name} : "${fk.column_name}"\n`;
  md +=
    "\n## Relationship notation\n\nThe ERD shows FK direction with generic one-to-many notation. PK/unique constraints can further restrict a relation to one-to-one; nullability and partial unique indexes must be read with the migrations.\n";
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, "database-schema.md"), md);
  await writeFile(join(folder, "database.erd.mmd"), erd);
  return { tables: tables.length, foreignKeys: fks.length };
}
