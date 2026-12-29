import { handle } from "@/server/http";
import { resetPassword } from "@/server/auth-handlers";
export const runtime = "nodejs";
export const POST = handle(resetPassword);
