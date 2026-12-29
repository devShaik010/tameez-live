import { handle, ok, readJson, assertSameOrigin, requireAdmin } from "@/server/http";
import * as commerce from "@/server/commerce";
export const POST=handle(async (request:Request,context:{params:Promise<{id:string}>})=>{assertSameOrigin(request);const user=await requireAdmin(request);const {id}=await context.params;return ok(await commerce.recordPayment(id,await readJson(request,commerce.paymentSchema),user));});
