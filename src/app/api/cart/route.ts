import {handle,ok,readJson,assertSameOrigin,requireUser} from "@/server/http";
import {getCart,saveCart,cartSchema} from "@/server/commerce";
export const GET=handle(async(request:Request)=>{const user=await requireUser(request);return ok(await getCart(user));});
export const PUT=handle(async(request:Request)=>{assertSameOrigin(request);const user=await requireUser(request);return ok(await saveCart(await readJson(request,cartSchema),user));});
