import { handle, ok } from "@/server/http";
import * as commerce from "@/server/commerce";
export const GET=handle(async (request:Request)=>{return ok(await commerce.listProducts(new URL(request.url)));});
