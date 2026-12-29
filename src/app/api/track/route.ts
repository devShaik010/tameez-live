import { handle, ok, requireUser, ApiError } from "@/server/http";
import * as commerce from "@/server/commerce";
export const GET=handle(async (request:Request)=>{const user=await requireUser(request);const number=new URL(request.url).searchParams.get("number");if(!number||number.length>100)throw new ApiError(400,"Provide a valid order number");return ok(await commerce.trackOrder(number,user));});
