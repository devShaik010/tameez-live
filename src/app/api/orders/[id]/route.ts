import { handle, ok, requireUser } from "@/server/http";
import * as commerce from "@/server/commerce";
export const GET=handle(async (request:Request,context:{params:Promise<{id:string}>})=>{const user=await requireUser(request);const {id}=await context.params;return ok(await commerce.getOrder(id,user));});
