import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
import nodemailer from "nodemailer";
import { db, transaction } from "../src/server/db";

async function main(){
 const selectedId=process.argv[2]==='--id'?process.argv[3]:null;
 if(selectedId && !/^[a-f0-9-]{36}$/.test(selectedId))throw new Error('Invalid message ID');
 const host=process.env.SMTP_HOST;const from=process.env.SMTP_FROM;
 const port=Number(process.env.SMTP_PORT||587);
 if(!host || !from || !Number.isInteger(port) || port<1 || port>65535)throw new Error('SMTP_HOST, valid SMTP_PORT and SMTP_FROM must be configured explicitly. No mail was sent.');
 if(Boolean(process.env.SMTP_USER)!==Boolean(process.env.SMTP_PASSWORD))throw new Error('Set both SMTP_USER and SMTP_PASSWORD, or neither for a trusted SMTP relay.');
 const localInsecure=process.env.NODE_ENV!=='production' && process.env.SMTP_ALLOW_INSECURE_LOCAL==='true' && ['localhost','127.0.0.1','::1'].includes(host);
 const secure=port===465;
 const transport=nodemailer.createTransport({
  host,port,secure,requireTLS:!secure&&!localInsecure,
  ...(process.env.SMTP_USER?{auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASSWORD}}:{}),
  connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000,
  tls:{minVersion:'TLSv1.2',rejectUnauthorized:true},
  logger:false,debug:false,
 });
 let delivered=0;let failed=0;
 try{
  // One worker invocation handles at most 25 messages. Schedule this trusted CLI
  // repeatedly; SKIP LOCKED lets independent workers safely share the outbox.
  for(let i=0;i<25;i++){
   const result=await transaction(async client=>{
    const {rows}=await client.query(`SELECT id,recipient,subject,body FROM mail_outbox WHERE delivered_at IS NULL AND expires_at>now()
     AND next_attempt_at<=now() AND attempts<5 AND ($1::text IS NULL OR id=$1) ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1`,[selectedId]);
    if(!rows[0])return 'empty';
    const row=rows[0];
    try{
     await transport.sendMail({from,to:row.recipient,subject:row.subject,text:row.body,messageId:`<${row.id}@tameez-outbox>`});
     // Clear reset URL once handed to SMTP; delivery status remains auditable.
     await client.query("UPDATE mail_outbox SET delivered_at=now(),attempts=attempts+1,last_error_code=NULL,body='[Delivered to configured SMTP transport]' WHERE id=$1",[row.id]);
     return 'delivered';
    }catch(error){
     const raw=(error as {code?:string}).code||'SMTP_FAILED';
     const code=/^[A-Z0-9_]{1,40}$/.test(raw)?raw:'SMTP_FAILED';
     await client.query("UPDATE mail_outbox SET attempts=attempts+1,last_error_code=$1,next_attempt_at=now()+interval '5 minutes' WHERE id=$2",[code,row.id]);
     return 'failed';
    }
   });
   if(result==='empty')break;
   if(result==='delivered')delivered++;else failed++;
  }
 }finally{transport.close();}
 console.log(`Mail worker completed: ${delivered} accepted by SMTP, ${failed} deferred. No message contents or credentials are logged.`);
 if(failed)process.exitCode=1;
}
main().catch(()=>{console.error('Mail worker failed. Check SMTP configuration and database availability. No credentials or message contents are logged.');process.exitCode=1;}).finally(()=>db.end());
