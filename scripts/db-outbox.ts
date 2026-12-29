import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
import { db, query } from "../src/server/db";
async function main(){
 if(process.env.NODE_ENV==='production' && process.env.ALLOW_PRODUCTION_OUTBOX!=='true')throw new Error('Production reset messages are sensitive. A trusted delivery operator must explicitly set ALLOW_PRODUCTION_OUTBOX=true.');
 const email=process.argv[2]?.trim().toLowerCase();
 if(!email)throw new Error('Usage: npm run db:outbox -- email@example.com (local mailbox only; never expose this CLI through HTTP)');
 await query('DELETE FROM mail_outbox WHERE expires_at<=now()');
 const {rows}=await query('SELECT recipient,subject,body,created_at FROM mail_outbox WHERE recipient=$1 AND expires_at>now() ORDER BY created_at DESC',[email]);
 for(const row of rows)console.log(`${row.created_at.toISOString()}\nTo: ${row.recipient}\n${row.subject}\n${row.body}\n`);
 if(!rows.length)console.log('No unexpired messages for this address.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>db.end());
