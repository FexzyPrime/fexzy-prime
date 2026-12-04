import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  getCorsHeaders,
  HttpError,
  jsonResponse,
  requireFexzy,
} from "../_shared/core-guard.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: getCorsHeaders(req) });
  }

  try {
    const { supabase } = await requireFexzy(req);

    if (req.method === "GET") {
      const monthStart = new Date();
      monthStart.setUTCDate(1);
      monthStart.setUTCHours(0, 0, 0, 0);

      const [spendRes, cfgRes, logsRes, deviceRes, approvalsRes] = await Promise.all([
        supabase.rpc("get_current_month_spend"),
        supabase.from("budget_config").select("*").eq("id", 1).single(),
        supabase
          .from("api_usage_logs")
          .select("model, task_category, tokens_in, tokens_out, cache_read_tokens, cost_usd, created_at")
          .gte("created_at", monthStart.toISOString())
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("device_status")
          .select("*")
          .eq("device_id", "fexzy-elitebook")
          .maybeSingle(),
        supabase
          .from("approval_queue")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending"),
      ]);

      return jsonResponse(req, {
        spend: spendRes.data?.[0] ?? {
          month_usd: 0,
          month_ngn: 0,
          cap_usd: 32,
          percent_used: 0,
        },
        config: cfgRes.data,
        recent_usage: logsRes.data ?? [],
        laptop: deviceRes.data,
        pending_approvals: approvalsRes.count ?? 0,
      });
    }

    if (req.method === "PATCH") {
      const body = await req.json();
      const updates: Record<string, number> = {};

      if (body.monthly_cap_usd !== undefined) {
        const cap = Number(body.monthly_cap_usd);
        if (Number.isNaN(cap) || cap < 1 || cap > 200) {
          throw new HttpError(400, "monthly_cap_usd must be between 1 and 200.");
        }
        updates.monthly_cap_usd = cap;
      }

      if (body.fx_rate_ngn_per_usd !== undefined) {
        const fx = Number(body.fx_rate_ngn_per_usd);
        if (Number.isNaN(fx) || fx < 100 || fx > 10000) {
          throw new HttpError(400, "Invalid fx_rate_ngn_per_usd.");
        }
        updates.fx_rate_ngn_per_usd = fx;
      }

      const { data, error } = await supabase
        .from("budget_config")
        .update(updates)
        .eq("id", 1)
        .select()
        .single();

      if (error) throw new HttpError(400, error.message);
      return jsonResponse(req, { config: data });
    }

    return jsonResponse(req, { error: "Method not allowed" }, 405);
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    const message = err instanceof Error ? err.message : "Internal server error";
    return jsonResponse(req, { error: message }, status);
  }
});