import {
  handle,
  ok,
  readJson,
  assertSameOrigin,
  requireUser,
} from "@/server/http";
import { saveCart, cartMergeSchema } from "@/server/commerce";
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const user = await requireUser(request);
  return ok(
    await saveCart(await readJson(request, cartMergeSchema), user, true),
  );
});
