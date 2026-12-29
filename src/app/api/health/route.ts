import { secretKey } from "@/server/auth";
import { query } from "@/server/db";
import { NextResponse } from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
 try { secretKey(); await query("SELECT 1"); return NextResponse.json({data:{status:"ok",database:"connected"}},{headers:{"Cache-Control":"no-store"}}); }
 catch { return NextResponse.json({error:"Service unavailable",code:"UNHEALTHY"},{status:503}); }
}
