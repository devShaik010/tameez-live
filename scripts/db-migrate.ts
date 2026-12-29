import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { db, transaction } from "../src/server/db";

async function main() {
  await transaction(async client=>{
    await client.query("SELECT pg_advisory_xact_lock(74829301)");
    await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY,applied_at timestamptz NOT NULL DEFAULT now())");
    const files=(await readdir(resolve('migrations'))).filter(f=>f.endsWith('.sql')).sort();
    for(const file of files){
      const exists=await client.query("SELECT 1 FROM schema_migrations WHERE name=$1",[file]);
      if(exists.rowCount)continue;
      await client.query(await readFile(resolve('migrations',file),'utf8'));
      await client.query("INSERT INTO schema_migrations(name) VALUES($1)",[file]);
      console.log(`Applied ${file}`);
    }
  });
  console.log('Database migrations up to date');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>db.end());
