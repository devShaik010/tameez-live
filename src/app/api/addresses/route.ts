import { handle, ok, readJson, assertSameOrigin, requireUser } from "@/server/http";
import * as commerce from "@/server/commerce";
export const GET=handle(async (request:Request)=>{const user=await requireUser(request);return ok(await commerce.listAddresses(user));});
export const POST=handle(async (request:Request)=>{assertSameOrigin(request); const user=await requireUser(request);return ok(await commerce.saveAddress(user,await readJson(request,commerce.addressSchema)),201);});
