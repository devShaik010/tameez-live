import { handle, ok, readJson, assertSameOrigin, requireUser, rateLimit } from "@/server/http";
import * as commerce from "@/server/commerce";
export const GET=handle(async (request:Request)=>{const user=await requireUser(request);return ok(await commerce.listOrders(new URL(request.url),user));});
export const POST=handle(async (request:Request)=>{assertSameOrigin(request);const user=await requireUser(request);await rateLimit(request,"create-order",30,3600,user.id);return ok(await commerce.createOrder(await readJson(request,commerce.orderSchema),user),201);});
