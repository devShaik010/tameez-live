import { handle, ok, requireAdmin } from "@/server/http";
import * as commerce from "@/server/commerce";
export const GET=handle(async (request:Request)=>{const user=await requireAdmin(request);return ok(await commerce.listOrders(new URL(request.url),user,true));});
