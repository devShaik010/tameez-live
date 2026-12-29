import { handle } from "@/server/http";
import { changePassword } from "@/server/auth-handlers";
export const runtime = "nodejs";
export const POST = handle(changePassword);
