import { handle, ok, readJson, assertSameOrigin, requireAdmin } from "@/server/http";
import * as commerce from "@/server/commerce";
export const PATCH=handle(async (request:Request,context:{params:Promise<{id:string}>})=>{assertSameOrigin(request);const user=await requireAdmin(request);const {id}=await context.params;return ok(await commerce.saveProduct(await readJson(request,commerce.productPatchSchema),user,id));});
