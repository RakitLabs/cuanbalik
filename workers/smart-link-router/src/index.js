const ALLOWED_HOSTS = {
  shopee: ["shopee.co.id", "s.shopee.co.id", "shope.ee"],
  lazada: ["lazada.co.id", "lazada.com", "lzd.co"],
  blibli: ["blibli.com", "blib.li"],
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function isAllowedDestination(raw, marketplace) {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const allowed = ALLOWED_HOSTS[marketplace] || [];
    const host = url.hostname.toLowerCase();
    if (!allowed.some((domain) => host === domain || host.endsWith("." + domain))) return null;
    return url;
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return json({ ok: true, service: "cuanbalik-smart-link-router", version: "1.0.0" });
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      return json({ error: "Method not allowed" }, 405);
    }
    const parts = url.pathname.split("/");
    const token = parts.length === 3 && parts[1] === "r" ? parts[2] : "";
    if (!/^cb_[a-f0-9]{32}$/.test(token)) return json({ error: "Not found" }, 404);

    const rpcUrl = new URL("/rest/v1/rpc/resolve_tracking_click", env.SUPABASE_URL);
    let rpc;
    try {
      rpc = await fetch(rpcUrl, {
        method: "POST",
        headers: {
          apikey: env.SUPABASE_ANON_KEY,
          authorization: `Bearer ${env.SUPABASE_ANON_KEY}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          p_tracking_token: token,
          p_user_agent: request.headers.get("user-agent") || "",
          p_referer: request.headers.get("referer") || "",
        }),
      });
    } catch {
      return json({ error: "Tracking service unavailable" }, 502);
    }
    if (!rpc.ok) return json({ error: "Tracking service unavailable" }, 502);
    const rows = await rpc.json();
    const record = Array.isArray(rows) ? rows[0] : undefined;
    if (!record) return json({ error: "Link not found or expired" }, 404);
    const destination = isAllowedDestination(record.destination_url, record.marketplace);
    if (!destination) return json({ error: "Destination rejected by safety policy" }, 400);
    return new Response(null, {
      status: 302,
      headers: {
        location: destination.toString(),
        "cache-control": "no-store, max-age=0",
        "referrer-policy": "no-referrer",
        "x-content-type-options": "nosniff",
      },
    });
  },
};