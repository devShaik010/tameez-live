import { handle, ok, readJson, assertSameOrigin, requireUser } from "@/server/http";
import * as commerce from "@/server/commerce";
export const GET=handle(async (request:Request)=>{const user=await requireUser(request);return ok(await commerce.getWishlist(user));});
export const POST=handle(async (request:Request)=>{assertSameOrigin(request);const user=await requireUser(request);const input=await readJson(request,commerce.wishlistSchema);return ok(await commerce.changeWishlist(user,input.productId));});
export const DELETE=handle(async (request:Request)=>{assertSameOrigin(request);const user=await requireUser(request);const input=await readJson(request,commerce.wishlistSchema);return ok(await commerce.changeWishlist(user,input.productId,true));});
