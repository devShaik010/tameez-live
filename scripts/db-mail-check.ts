import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
import assert from "node:assert/strict";
import net from "node:net";
import { spawn } from "node:child_process";
import { query, db } from "../src/server/db";

async function main(){
 if(process.env.NODE_ENV==='production')throw new Error('Mail regression is restricted to an isolated development database');
 let rejected=false;let received=0;const ids:string[]=[];
 const sockets=new Set<net.Socket>();
 const smtp=net.createServer(socket=>{
  sockets.add(socket);socket.on('close',()=>sockets.delete(socket));
  socket.write('220 localhost fixture SMTP\r\n');let buffer='';let data=false;
  socket.on('data',chunk=>{
   buffer+=chunk.toString();let index;
   while((index=buffer.indexOf('\r\n'))>=0){
    const line=buffer.slice(0,index);buffer=buffer.slice(index+2);
    if(data){if(line==='.'){data=false;received++;socket.write('250 queued\r\n');}continue;}
    if(line.startsWith('EHLO')||line.startsWith('HELO'))socket.write('250 localhost\r\n');
    else if(line.startsWith('MAIL FROM'))socket.write(rejected?'550 fixture rejection\r\n':'250 sender accepted\r\n');
    else if(line.startsWith('RCPT TO'))socket.write('250 recipient accepted\r\n');
    else if(line==='DATA'){data=true;socket.write('354 end with dot\r\n');}
    else if(line==='QUIT'){socket.end('221 bye\r\n');}
    else socket.write('250 ok\r\n');
   }
  });
 });
 await new Promise<void>(resolve=>smtp.listen(0,'127.0.0.1',resolve));
 const port=(smtp.address() as net.AddressInfo).port;
 async function run(id:string){return new Promise<{code:number|null;output:string}>((resolve,reject)=>{
  const child=spawn(process.execPath,['--import','tsx','scripts/mail-deliver.ts','--id',id],{cwd:process.cwd(),env:{...process.env,NODE_ENV:'development',SMTP_HOST:'127.0.0.1',SMTP_PORT:String(port),SMTP_FROM:'fixture@example.test',SMTP_USER:'',SMTP_PASSWORD:'',SMTP_ALLOW_INSECURE_LOCAL:'true'}});
  let output='';child.stdout.on('data',d=>output+=d);child.stderr.on('data',d=>output+=d);child.on('error',reject);child.on('close',code=>resolve({code,output}));
 });}
 try{
  const {rows}=await query<{id:string}>("INSERT INTO mail_outbox(recipient,subject,body,expires_at) VALUES('fixture@example.test','Local test','DO-NOT-LOG-FIXTURE-PAYLOAD',now()+interval '10 minutes') RETURNING id");
  const id=rows[0].id;ids.push(id);
  let result=await run(id);assert.equal(result.code,0);assert(!result.output.includes('DO-NOT-LOG-FIXTURE-PAYLOAD'));assert.equal(received,1);
  let row=(await query('SELECT * FROM mail_outbox WHERE id=$1',[id])).rows[0];assert(row.delivered_at);assert.equal(row.attempts,1);assert(!row.body.includes('DO-NOT-LOG-FIXTURE-PAYLOAD'));
  await run(id);assert.equal(received,1); // Already delivered messages are skipped.
  const failed=(await query<{id:string}>("INSERT INTO mail_outbox(recipient,subject,body,expires_at) VALUES('fixture@example.test','Local retry','DO-NOT-LOG-FIXTURE-PAYLOAD',now()+interval '10 minutes') RETURNING id")).rows[0].id;ids.push(failed);
  rejected=true;result=await run(failed);assert.equal(result.code,1);assert(!result.output.includes('DO-NOT-LOG-FIXTURE-PAYLOAD'));
  row=(await query('SELECT * FROM mail_outbox WHERE id=$1',[failed])).rows[0];assert.equal(row.delivered_at,null);assert.equal(row.attempts,1);assert(row.last_error_code);assert(new Date(row.next_attempt_at)>new Date());
  rejected=false;await query('UPDATE mail_outbox SET next_attempt_at=now() WHERE id=$1',[failed]);
  result=await run(failed);assert.equal(result.code,0);row=(await query('SELECT * FROM mail_outbox WHERE id=$1',[failed])).rows[0];assert(row.delivered_at);assert.equal(row.attempts,2);assert.equal(received,2);
  console.log('SMTP outbox regression passed: local-only SMTP acceptance, no payload logs, delivered-body redaction, duplicate avoidance, deferred failure and successful retry. No external mail was sent.');
 }finally{
  await query('DELETE FROM mail_outbox WHERE id=ANY($1::text[])',[ids]);
  for(const socket of sockets)socket.destroy();
  await new Promise<void>(resolve=>smtp.close(()=>resolve()));
 }
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>db.end());
