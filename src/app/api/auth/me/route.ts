import { handle } from "@/server/http";
import { me, updateMe } from "@/server/auth-handlers";
export const runtime = "nodejs";
export const GET = handle(me);
export const PATCH = handle(updateMe);
