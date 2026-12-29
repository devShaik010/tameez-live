import { handle } from "@/server/http";
import { refresh } from "@/server/auth-handlers";
export const runtime = "nodejs";
export const POST = handle(refresh);
