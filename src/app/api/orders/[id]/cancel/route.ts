import { handle, ok, assertSameOrigin, requireUser } from "@/server/http";
import { cancelOrder } from "@/server/commerce";

export const POST = handle(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    assertSameOrigin(request);
    const user = await requireUser(request);
    const { id } = await context.params;
    return ok(await cancelOrder(id, user));
  },
);
