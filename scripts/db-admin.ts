import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
import bcrypt from "bcryptjs";
import { db, transaction } from "../src/server/db";

async function main(){
 const email=process.env.ADMIN_EMAIL?.trim().toLowerCase();const password=process.env.ADMIN_PASSWORD;const name=process.env.ADMIN_NAME?.trim()||'Tameez administrator';
 if(!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !password || password.length<16 || Buffer.byteLength(password)>72)throw new Error('Set ADMIN_EMAIL and a unique ADMIN_PASSWORD (16–72 UTF-8 bytes), optional ADMIN_NAME. No password is generated or printed.');
 const hash=await bcrypt.hash(password,12);
 await transaction(async client=>{
  await client.query('SELECT pg_advisory_xact_lock(74829303)');
  const existing=await client.query('SELECT id FROM users WHERE email=$1',[email]);
  if(existing.rowCount)throw new Error('Account already exists. Bootstrap refuses to alter credentials or promote an existing customer. Choose a new administrator email.');
  const {rows}=await client.query("INSERT INTO users(email,name,password_hash,role) VALUES($1,$2,$3,'admin') RETURNING id",[email,name,hash]);
  await client.query("INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES($1,'admin.bootstrap','users',$1,'{}')",[rows[0].id]);
 });
 console.log(`Administrator ${email} created. Remove ADMIN_PASSWORD from your environment after bootstrap.`);
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>db.end());
