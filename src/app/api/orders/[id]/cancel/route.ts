import { handle, ok, assertSameOrigin, requireUser } from "@/server/http";
import * as commerce from "@/server/commerce";
export const POST=handle(async (request:Request,context:{params:Promise<{id:string}>})=>{assertSameOrigin(request);const user=await requireUser(request);const {id}=await context.params;return ok(await commerce.updateOrder(id,{status:"cancelled"},user,true));});
