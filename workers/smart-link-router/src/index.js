const ALLOWED_HOSTS = {
  shopee: [
    "shopee.co.id",
    "s.shopee.co.id",
    "shp.ee",
    "id.shp.ee",
    "shope.ee",
  ],
  lazada: [
    "lazada.co.id",
    "s.lazada.co.id",
    "lazada.com",
    "lzd.co",
  ],
  blibli: [
    "blibli.com",
    "blib.li",
    "blibli.onelink.me",
  ],
  // Exact TikTok-owned hosts only; no wildcard/subdomain matching for this experimental route.
  tiktok: [
    "tiktok.com",
    "www.tiktok.com",
    "shop.tiktok.com",
    "vt.tiktok.com",
    "vm.tiktok.com",
    "vt.tokopedia.com", // TikTok Shop share-link short domain (experimental)
    "tk.tokopedia.com", // TikTok Shop alternate share-link short domain (experimental)
  ],
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function safeDestination(raw, marketplace) {
  try {
    const destination = new URL(raw);
    if (
      destination.protocol !== "https:" ||
      destination.username ||
      destination.password
    ) {
      return null;
    }

    const hostname = destination.hostname.toLowerCase();
    const allowedHosts = ALLOWED_HOSTS[marketplace] || [];

    if (marketplace === "tiktok") {
      // Experimental TikTok routing: exact official hosts, HTTPS default port only,
      // and no URL credentials. This rejects lookalike suffixes and hostname spoofing.
      return destination.port === "" && allowedHosts.includes(hostname)
        ? destination
        : null;
    }
    const isAllowed = allowedHosts.some(
      (domain) =>
        hostname === domain || hostname.endsWith(`.${domain}`),
    );

    return isAllowed ? destination : null;
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return json({
        ok: true,
        service: "cuanbalik-smart-link-router",
        version: "1.0.7",
      });
    }

    if (url.pathname === "/resolve/lazada") {
      const origin = request.headers.get("origin") || "";
      const allowedOrigin =
        origin === "https://cuanbalik.vercel.app" ||
        origin === "https://fixkembalian.vercel.app" ||
        /^https:\/\/[a-z0-9-]+-rakit-labs\.vercel\.app$/.test(origin);
      const corsHeaders = allowedOrigin ? {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "POST, OPTIONS",
        "access-control-allow-headers": "content-type",
        "access-control-max-age": "86400",
        "vary": "Origin",
      } : {};
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: corsHeaders });
      }
      if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
      const corsJson = (data, status = 200) => new Response(JSON.stringify(data), {
        status,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...corsHeaders },
      });

      let body;
      try {
        body = await request.json();
      } catch {
        return corsJson({ error: "Invalid JSON body" }, 400);
      }

      const source = safeDestination(body?.url, "lazada");
      if (!source || source.port !== "") {
        return corsJson({ error: "URL Lazada HTTPS tidak valid" }, 400);
      }

      try {
        const response = await fetch(source.toString(), {
          method: "GET",
          redirect: "follow",
          headers: {
            "user-agent": "Mozilla/5.0 (compatible; CuanBalikLinkResolver/1.0)",
            "accept": "text/html,application/xhtml+xml",
          },
        });
        const finalUrl = safeDestination(response.url || source.toString(), "lazada");
        try { await response.body?.cancel(); } catch {}
        if (!response.ok || !finalUrl || finalUrl.port !== "" ||
            !(finalUrl.hostname === "lazada.co.id" || finalUrl.hostname.endsWith(".lazada.co.id")) ||
            !finalUrl.pathname.startsWith("/products/")) {
          return corsJson({ error: "Link pendek tidak mengarah ke halaman produk Lazada Indonesia." }, 422);
        }
        return corsJson({ destination_url: finalUrl.toString() });
      } catch {
        return corsJson({ error: "Gagal membuka link pendek Lazada. Coba salin ulang link dari Lazada." }, 502);
      }
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return json({ error: "Method not allowed" }, 405);
    }

    const pathParts = url.pathname.split("/");
    const token =
      pathParts.length === 3 && pathParts[1] === "r"
        ? pathParts[2]
        : "";

    if (!/^cb_[a-f0-9]{32}$/.test(token)) {
      return json({ error: "Not found" }, 404);
    }

    let rpcResponse;
    try {
      rpcResponse = await fetch(
        new URL("/rest/v1/rpc/resolve_tracking_click", env.SUPABASE_URL),
        {
          method: "POST",
          headers: {
            apikey: env.SUPABASE_PUBLISHABLE_KEY,
            "x-cb-token": token,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            p_tracking_token: token,
            p_user_agent: request.headers.get("user-agent") || "",
            p_referer: request.headers.get("referer") || "",
          }),
        },
      );
    } catch {
      return json({ error: "Tracking service unavailable" }, 502);
    }

    if (!rpcResponse.ok) {
      return json({ error: "Tracking service unavailable" }, 502);
    }

    const rows = await rpcResponse.json();
    const row = Array.isArray(rows) ? rows[0] : undefined;

    if (!row) {
      return json({ error: "Link not found or expired" }, 404);
    }

    // The RPC records the click before destination validation and redirect.
    const destination = safeDestination(
      row.destination_url,
      row.marketplace,
    );

    if (!destination) {
      return json(
        { error: "Destination rejected by safety policy" },
        400,
      );
    }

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
