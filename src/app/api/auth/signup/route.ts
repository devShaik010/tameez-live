import { handle } from "@/server/http";
import { signup } from "@/server/auth-handlers";
export const runtime = "nodejs";
export const POST = handle(signup);
