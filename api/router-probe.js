export default async function handler(req,res) {
  const base = "https://cuanbalik-router.cuanbalik.workers.dev";
  const tests = [
    ["health", base + "/health"],
    ["unknown_token", base + "/r/cb_00000000000000000000000000000000"]
  ];
  const token = typeof req.query?.token === "string" ? req.query.token : "";
  if (/^cb_[a-f0-9]{32}$/.test(token)) tests.push(["valid_token", base + "/r/" + token]);
  const results = {};
  for (const [name,url] of tests) {
    try {
      const r = await fetch(url, { redirect: "manual", headers: { "user-agent": "CuanBalik-Worker-Probe/1.0" } });
      results[name] = {
        status: r.status,
        location: r.headers.get("location"),
        body: name === "health" ? await r.text() : undefined
      };
    } catch (error) {
      results[name] = { error: String(error) };
    }
  }
  res.setHeader("cache-control","no-store");
  res.status(200).json(results);
}