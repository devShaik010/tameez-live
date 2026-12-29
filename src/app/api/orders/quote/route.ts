import { handle, ok, readJson, assertSameOrigin, requireUser } from "@/server/http";
import * as commerce from "@/server/commerce";
export const POST=handle(async (request:Request)=>{assertSameOrigin(request);const user=await requireUser(request);return ok(await commerce.quoteOrder(await readJson(request,commerce.quoteSchema),user));});
