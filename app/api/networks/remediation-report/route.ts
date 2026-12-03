import type { NextRequest } from "next/server";
import { riskRemediationReport } from "@/lib/risk-remediation-report";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function GET(request: NextRequest) { return riskRemediationReport(request, "network"); }
