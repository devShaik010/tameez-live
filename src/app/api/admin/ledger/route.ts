import { handle, ok, readJson, assertSameOrigin, requireAdmin } from "@/server/http";
import * as commerce from "@/server/commerce";
export const GET=handle(async (request:Request)=>{await requireAdmin(request);return ok(await commerce.listLedger(new URL(request.url)));});
export const POST=handle(async (request:Request)=>{assertSameOrigin(request);const user=await requireAdmin(request);return ok(await commerce.addLedger(await readJson(request,commerce.ledgerSchema),user),201);});
