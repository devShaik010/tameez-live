import { handle, ok, readJson, assertSameOrigin, rateLimit } from "@/server/http";
import * as commerce from "@/server/commerce";
import { db } from "@/server/db";
export const POST=handle(async (request:Request)=>{assertSameOrigin(request);await rateLimit(request,"newsletter",10,3600);const {email}=await readJson(request,commerce.newsletterSchema);await rateLimit(request,"newsletter-email",3,3600,email);await db.query("INSERT INTO newsletter(email) VALUES($1) ON CONFLICT DO NOTHING",[email]);return ok({subscribed:true});});
