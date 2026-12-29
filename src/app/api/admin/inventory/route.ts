import { handle, ok, readJson, assertSameOrigin, requireAdmin } from "@/server/http";
import * as commerce from "@/server/commerce";
export const GET=handle(async (request:Request)=>{await requireAdmin(request);return ok(await commerce.listInventory(new URL(request.url)));});
export const POST=handle(async (request:Request)=>{assertSameOrigin(request);const user=await requireAdmin(request);return ok(await commerce.adjustStock(await readJson(request,commerce.inventorySchema),user));});
