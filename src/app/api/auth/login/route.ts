import { handle } from "@/server/http";
import { login } from "@/server/auth-handlers";
export const runtime = "nodejs";
export const POST = handle(login);
