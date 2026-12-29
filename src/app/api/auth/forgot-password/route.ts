import { handle } from "@/server/http";
import { forgotPassword } from "@/server/auth-handlers";
export const runtime = "nodejs";
export const POST = handle(forgotPassword);
