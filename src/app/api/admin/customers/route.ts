import { handle, ok, requireAdmin } from "@/server/http";
import * as commerce from "@/server/commerce";
export const GET=handle(async (request:Request)=>{await requireAdmin(request);return ok(await commerce.listCustomers(new URL(request.url)));});
