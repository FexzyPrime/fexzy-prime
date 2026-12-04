import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  getCorsHeaders,
  HttpError,
  jsonResponse,
  redactSecrets,
  requireFexzy,
} from "../_shared/core-guard.ts";
import { generateEmbedding, toVectorLiteral } from "../_shared/ai-client.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: getCorsHeaders(req) });
  }

  try {
    const { supabase } = await requireFexzy(req);
    const url = new URL(req.url);
    const type = url.searchParams.get("type") ?? "all"; // facts | episodic | styles | all

    // GET: list or semantic search memories
    if (req.method === "GET") {
      const search = url.searchParams.get("q")?.trim();

      if (search && (type === "episodic" || type === "styles")) {
        const vec = toVectorLiteral(await generateEmbedding(search));
        if (type === "episodic") {
          const { data, error } = await supabase.rpc("match_episodic_memories", {
            query_embedding: vec,
            match_threshold: 0.30,
            match_count: 15,
          });
          if (error) throw new HttpError(500, error.message);
          return jsonResponse(req, { episodic: data ?? [] });
        } else {
          const { data, error } = await supabase.rpc("match_style_samples", {
            query_embedding: vec,
            target_channel: url.searchParams.get("channel"),
            match_count: 15,
          });
          if (error) throw new HttpError(500, error.message);
          return jsonResponse(req, { styles: data ?? [] });
        }
      }

      const [facts, episodic, styles] = await Promise.all([
        type === "all" || type === "facts"
          ? supabase.from("core_facts").select("*").order("updated_at", { ascending: false })
          : Promise.resolve({ data: [] }),
        type === "all" || type === "episodic"
          ? supabase
            .from("episodic_memories")
            .select("id, summary, category, source_type, confidence, is_pinned, expires_at, created_at")
            .order("is_pinned", { ascending: false })
            .order("created_at", { ascending: false })
            .limit(100)
          : Promise.resolve({ data: [] }),
        type === "all" || type === "styles"
          ? supabase
            .from("style_samples")
            .select("id, channel, recipient_type, context_prompt, fexzy_reply, created_at")
            .order("created_at", { ascending: false })
            .limit(100)
          : Promise.resolve({ data: [] }),
      ]);

      return jsonResponse(req, {
        facts: facts.data ?? [],
        episodic: episodic.data ?? [],
        styles: styles.data ?? [],
      });
    }

    // POST: create Core Fact, Episodic Memory, or Style Sample (with automatic embedding)
    if (req.method === "POST") {
      const body = await req.json();

      if (body.kind === "fact") {
        const cleanVal = redactSecrets(String(body.fact_value ?? "").trim());
        const cleanKey = String(body.fact_key ?? "").trim().toLowerCase().replace(/\s+/g, "_");
        if (!cleanKey || !cleanVal) throw new HttpError(400, "fact_key and fact_value are required.");

        const { data, error } = await supabase
          .from("core_facts")
          .upsert(
            {
              category: body.category ?? "preference",
              fact_key: cleanKey,
              fact_value: cleanVal,
              source_type: "direct_user",
              is_active: true,
            },
            { onConflict: "category,fact_key" },
          )
          .select()
          .single();

        if (error) throw new HttpError(400, error.message);
        return jsonResponse(req, { fact: data }, 201);
      }

      if (body.kind === "episodic") {
        const cleanSummary = redactSecrets(String(body.summary ?? "").trim());
        if (!cleanSummary) throw new HttpError(400, "summary is required.");

        const vec = toVectorLiteral(await generateEmbedding(cleanSummary));
        const { data, error } = await supabase
          .from("episodic_memories")
          .insert({
            summary: cleanSummary,
            category: body.category ?? "general",
            source_type: "direct_user",
            is_pinned: Boolean(body.is_pinned),
            embedding: vec,
          })
          .select("id, summary, category, source_type, confidence, is_pinned, created_at")
          .single();

        if (error) throw new HttpError(400, error.message);
        return jsonResponse(req, { memory: data }, 201);
      }

      if (body.kind === "style") {
        const contextPrompt = redactSecrets(String(body.context_prompt ?? "").trim());
        const fexzyReply = redactSecrets(String(body.fexzy_reply ?? "").trim());
        if (!contextPrompt || !fexzyReply) {
          throw new HttpError(400, "context_prompt and fexzy_reply are required.");
        }

        const embedText = `${body.channel ?? "general"} ${body.recipient_type ?? "general"}: ${contextPrompt}`;
        const vec = toVectorLiteral(await generateEmbedding(embedText));

        const { data, error } = await supabase
          .from("style_samples")
          .insert({
            channel: body.channel ?? "general",
            recipient_type: body.recipient_type ?? "general",
            context_prompt: contextPrompt,
            fexzy_reply: fexzyReply,
            embedding: vec,
          })
          .select("id, channel, recipient_type, context_prompt, fexzy_reply, created_at")
          .single();

        if (error) throw new HttpError(400, error.message);
        return jsonResponse(req, { style: data }, 201);
      }

      throw new HttpError(400, "Invalid kind. Use 'fact', 'episodic', or 'style'.");
    }

    // PATCH: edit a Core Fact or pin/unpin an Episodic Memory
    if (req.method === "PATCH") {
      const body = await req.json();
      if (!body.id) throw new HttpError(400, "id is required.");

      if (body.kind === "fact") {
        const updates: Record<string, unknown> = { source_type: "verified_edit" };
        if (body.fact_value !== undefined) {
          updates.fact_value = redactSecrets(String(body.fact_value).trim());
        }
        if (body.is_active !== undefined) updates.is_active = Boolean(body.is_active);

        const { data, error } = await supabase
          .from("core_facts")
          .update(updates)
          .eq("id", body.id)
          .select()
          .single();
        if (error) throw new HttpError(400, error.message);
        return jsonResponse(req, { fact: data });
      }

      if (body.kind === "episodic") {
        const updates: Record<string, unknown> = {};
        if (body.is_pinned !== undefined) updates.is_pinned = Boolean(body.is_pinned);
        if (body.summary !== undefined) {
          const clean = redactSecrets(String(body.summary).trim());
          updates.summary = clean;
          updates.embedding = toVectorLiteral(await generateEmbedding(clean));
        }

        const { data, error } = await supabase
          .from("episodic_memories")
          .update(updates)
          .eq("id", body.id)
          .select("id, summary, category, is_pinned, created_at")
          .single();
        if (error) throw new HttpError(400, error.message);
        return jsonResponse(req, { memory: data });
      }

      throw new HttpError(400, "Invalid kind for PATCH.");
    }

    // DELETE: one-click permanent removal of any memory, fact, or style sample
    if (req.method === "DELETE") {
      const id = url.searchParams.get("id");
      const kind = url.searchParams.get("kind");
      if (!id || !kind) throw new HttpError(400, "id and kind query params are required.");

      const tableMap: Record<string, string> = {
        fact: "core_facts",
        episodic: "episodic_memories",
        style: "style_samples",
      };
      const table = tableMap[kind];
      if (!table) throw new HttpError(400, "Invalid kind.");

      const { error } = await supabase.from(table).delete().eq("id", id);
      if (error) throw new HttpError(400, error.message);
      return jsonResponse(req, { deleted: true, id, kind });
    }

    return jsonResponse(req, { error: "Method not allowed" }, 405);
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    const message = err instanceof Error ? err.message : "Internal server error";
    return jsonResponse(req, { error: message }, status);
  }
});