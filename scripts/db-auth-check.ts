import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import * as auth from "../src/server/auth-handlers";
import { handle } from "../src/server/http";
import { rateLimit, requireAdmin, hashToken } from "../src/server/auth";
import { db, query } from "../src/server/db";

if(process.env.NODE_ENV==='production')throw new Error('Authentication regression mutates fixture accounts; run only against an isolated development database');
const testIp=`2001:db8:${randomUUID().slice(0,4)}:${randomUUID().slice(0,4)}::1`;
process.env.TRUST_PROXY='true';
const base=process.env.APP_URL || 'http://localhost:3000';
const email=`auth-test-${randomUUID()}@example.test`;
const initialPassword='Local-Test-Password-2026!';
const nextPassword='Changed-Test-Password-2026!';
let jar:Record<string,string>={};
let uid='';let assertions=0;
function request(body?:unknown,origin=base){return new Request(`${base}/api/auth/test`,{method:body===undefined?'GET':'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Forwarded-For':testIp,Cookie:Object.entries(jar).map(([k,v])=>`${k}=${v}`).join('; ')},...(body===undefined?{}:{body:JSON.stringify(body)})});}
async function call(fn:(r:Request)=>Promise<Response>,body?:unknown,status=200,origin=base){
 const response=await handle(fn)(request(body,origin));
 assert.equal(response.status,status,`Unexpected HTTP status for ${fn.name}`);assertions++;
 const cookies=response.headers.getSetCookie();
 for(const raw of cookies){const pair=raw.split(';')[0];const split=pair.indexOf('=');jar[pair.slice(0,split)]=pair.slice(split+1);}
 return {response,json:await response.json()};
}
async function main(){
 try{
  await call(auth.signup,{name:'Test user',email,password:initialPassword},403,'https://invalid.example');
  await call(auth.signup,{name:'Test user',email,password:initialPassword,role:'admin'},400);
  const created=await call(auth.signup,{name:'Test user',email,password:initialPassword},201);
  uid=created.json.data.id;assert.equal(created.json.data.role,'customer');assertions++;
  assert(created.response.headers.getSetCookie().every(cookie=>cookie.includes('HttpOnly')&&cookie.includes('SameSite=lax')));assertions++;
  assert.equal((await call(auth.me)).json.data.email,email);assertions++;
  const adminOnly=async (r:Request)=>{await requireAdmin(r);return new Response();};
  await call(adminOnly,undefined,403);
  await call(auth.signup,{name:'Test user',email,password:initialPassword},409);
  await call(auth.login,{email,password:'incorrect'},401);
  await call(auth.updateMe,{name:'Updated person'});
  assert.equal((await call(auth.me)).json.data.name,'Updated person');assertions++;
  const beforeRotation={...jar};
  await call(auth.refresh,{});
  assert.notEqual(jar.tameez_refresh,beforeRotation.tameez_refresh);assertions++;
  const afterRotation={...jar};jar=beforeRotation;
  await call(auth.refresh,{},401);jar=afterRotation;
  await call(auth.me,undefined,401); // Replay revoked the entire session.
  await call(auth.login,{email,password:initialPassword});
  const secondSession={...jar};
  await call(auth.login,{email,password:initialPassword});
  await call(auth.changePassword,{currentPassword:initialPassword,newPassword:nextPassword});
  const changedSession={...jar};jar=secondSession;
  await call(auth.me,undefined,401);jar=changedSession;
  await call(auth.me);
  await call(auth.login,{email,password:initialPassword},401);
  await call(auth.forgotPassword,{email});
  const mail=await query<{body:string}>('SELECT body FROM mail_outbox WHERE recipient=$1',[email]);
  assert.equal(mail.rowCount,1);assertions++;
  const token=new URL(mail.rows[0].body.split(' ').at(-1)!).searchParams.get('token');assert(token);assertions++;
  const resetTokenRow=await query<{token_hash:string}>('SELECT token_hash FROM password_reset_tokens WHERE user_id=$1 AND used_at IS NULL',[uid]);
  assert.equal(resetTokenRow.rows[0].token_hash,hashToken(token));assertions++;
  await call(auth.resetPassword,{token,password:initialPassword});
  await call(auth.resetPassword,{token,password:initialPassword},400);
  jar=changedSession;await call(auth.me,undefined,401);
  await call(auth.login,{email,password:initialPassword});
  await query('UPDATE users SET is_active=false WHERE id=$1',[uid]);
  await call(auth.me,undefined,401);
  await call(auth.refresh,{},401);
  await query('UPDATE users SET is_active=true WHERE id=$1',[uid]);
  await call(auth.login,{email,password:initialPassword});
  const beforeLogout={...jar};await call(auth.logout,{});jar=beforeLogout;await call(auth.me,undefined,401);
  const rateScope=`auth-check-${uid}`;
  const rateFn=async(r:Request)=>{await rateLimit(r,rateScope,2,60);return Response.json({data:true});};
  await call(rateFn,{});await call(rateFn,{});await call(rateFn,{},429);
  await query('DELETE FROM rate_limits WHERE key=$1',[hashToken(`${rateScope}:${testIp}:`)]);
  console.log(`Authentication DB regression passed (${assertions} assertions): signup/role restrictions, origin, login, cookie flags, live user/session checks, refresh rotation/replay, profile, password change, reset hashing/single-use, logout and database rate limits.`);
 }finally{
  if(uid){
   await query('DELETE FROM session_refresh_history WHERE session_id IN (SELECT id FROM sessions WHERE user_id=$1)',[uid]);
   await query('DELETE FROM sessions WHERE user_id=$1',[uid]);
   await query('DELETE FROM password_reset_tokens WHERE user_id=$1',[uid]);
   await query('DELETE FROM mail_outbox WHERE recipient=$1',[email]);
   await query('DELETE FROM users WHERE id=$1',[uid]);
  }
 }
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>db.end());
