// Regenerates public/sitemap.xml before each build, adding every published blog article.
import fs from "node:fs";

const SITE = "https://muhazidentalclinic.org";
const env = Object.fromEntries(
  (fs.existsSync(".env") ? fs.readFileSync(".env", "utf8") : "")
    .split("\n").filter((l) => l.includes("="))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; })
);
const URL_ = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL;
const KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY;

const pages = [
  ["/", "daily", "1.0"], ["/services", "weekly", "0.9"], ["/book", "weekly", "0.9"],
  ["/blog", "daily", "0.9"], ["/about", "monthly", "0.8"], ["/doctors", "monthly", "0.8"],
  ["/contact", "monthly", "0.8"], ["/reviews", "weekly", "0.8"], ["/gallery", "weekly", "0.7"],
  ["/connect", "monthly", "0.5"], ["/privacy", "yearly", "0.3"], ["/terms", "yearly", "0.3"],
  ["/dental-clinic-rwamagana", "monthly", "0.9"],
];

let posts = [];
try {
  const r = await fetch(`${URL_}/rest/v1/blog_posts?select=slug,updated_at,published_at&is_published=eq.true&order=published_at.desc`,
    { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
  if (r.ok) posts = await r.json();
  else console.warn("sitemap: blog fetch failed", r.status);
} catch (e) { console.warn("sitemap: blog fetch error", e.message); }

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const entry = (loc, freq, pri, lastmod) =>
  `  <url>\n    <loc>${esc(SITE + loc)}</loc>\n${lastmod ? `    <lastmod>${new Date(lastmod).toISOString()}</lastmod>\n` : ""}    <changefreq>${freq}</changefreq>\n    <priority>${pri}</priority>\n  </url>`;

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...pages.map(([p, f, pr]) => entry(p, f, pr)),
   ...posts.filter((p) => p.slug).map((p) => entry(`/blog/${encodeURIComponent(p.slug)}`, "monthly", "0.7", p.updated_at || p.published_at))].join("\n")}
</urlset>
`;
fs.writeFileSync("public/sitemap.xml", xml);
console.log(`sitemap: ${pages.length} pages + ${posts.length} articles`);
