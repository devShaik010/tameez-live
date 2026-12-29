import { handle, ok } from "@/server/http";
import * as commerce from "@/server/commerce";
export const GET=handle(async (request:Request,context:{params:Promise<{slug:string}>})=>{const {slug}=await context.params; return ok(await commerce.getProduct(slug));});
