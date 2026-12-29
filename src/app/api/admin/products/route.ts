import { handle, ok, readJson, assertSameOrigin, requireAdmin } from "@/server/http";
import * as commerce from "@/server/commerce";
export const GET=handle(async (request:Request)=>{await requireAdmin(request);return ok(await commerce.listProducts(new URL(request.url),true));});
export const POST=handle(async (request:Request)=>{assertSameOrigin(request);const user=await requireAdmin(request);return ok(await commerce.saveProduct(await readJson(request,commerce.productSchema),user),201);});
