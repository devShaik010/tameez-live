import { handle } from "@/server/http";
import { logout } from "@/server/auth-handlers";
export const runtime = "nodejs";
export const POST = handle(logout);
