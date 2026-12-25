// Build glue. index.html is the town. pages.html is the React app for essays, and it also
// answers every other address (GitHub Pages serves it as 404.html).
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { Connect, Plugin } from "vite";
import { places } from "./src/town/data";
import { essays } from "./src/data/essays";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// The plain page: everything in the town as ordinary text, for people in a hurry, search engines and screen readers.
function plainPage() {
  const item = (id: string) => {
    const p = places.find((x) => x.id === id)!;
    const facts = p.facts.map(([k, v]) => `<li>${esc(k)}: ${esc(v)}</li>`).join("");
    return `<h3>${esc(p.name)}</h3><p>${esc(p.text)}</p>${facts && `<ul class="facts">${facts}</ul>`}${p.link ? `<a href="${p.link[1]}">${esc(p.link[0])}</a>` : ""}`;
  };
  const by = (...ids: string[]) => ids.map(item).join("");
  const list = essays.map((e) => `<li><a href="/essays/${e.id}/">${esc(e.title)}</a><p>${esc(e.excerpt)}</p></li>`).join("");
  return `<div class="in"><button id="back" class="btn">Back to the town</button>
<h1>E-Yong Lee</h1>
<p>I make Curilo Pocket, a games console that teaches kids maths, reading and coding. Before that I built a tutoring company from my living room to four locations.</p>
<p><a href="https://github.com/3y0ng">GitHub</a>, <a href="https://www.linkedin.com/in/e-yong-lee/">LinkedIn</a></p>
<h2>What I'm building now</h2>${by("curilo", "studio")}
<h2>What I built before</h2>${by("lee", "pyreel")}
<h2>Smaller things</h2>${by("footlib", "groundwork", "eyongdj", "treehouse", "grandpa", "givemap")}
<h2>Essays</h2><ul class="list">${list}</ul>
<form id="news" class="news"><label for="email">Newsletter</label><p>hear my occasional thoughts on building.</p>
<div><input id="email" name="email" type="email" required autocomplete="email" placeholder="you@email.com"><button class="btn">Subscribe</button></div><output></output></form></div>`;
}

const toPages = (file: string): Connect.NextHandleFunction => (req, _res, next) => {
  const path = (req.url ?? "/").split("?")[0];
  if (path !== "/" && !path.includes(".") && !path.startsWith("/@") && req.headers.accept?.includes("text/html")) req.url = file;
  next();
};

export function site(): Plugin {
  let out = "dist";
  return {
    name: "eyong-site",
    config: () => ({ build: { rollupOptions: { input: ["index.html", "pages.html"] } } }),
    configResolved: (c) => { out = c.build.outDir; },
    configureServer: (s) => { s.middlewares.use(toPages("/pages.html")); },
    configurePreviewServer: (s) => { s.middlewares.use(toPages("/404.html")); },
    transformIndexHtml: (html) => html.replace("<!--plain-->", plainPage),
    // Each essay gets a real file, so links to it load normally and share with their own title.
    writeBundle() {
      const html = readFileSync(`${out}/pages.html`, "utf8");
      const page = (path: string, title: string, text: string) => {
        mkdirSync(`${out}/${path}`, { recursive: true });
        writeFileSync(`${out}/${path}/index.html`, html
          .replace(/<title>.*?<\/title>/, () => `<title>${esc(title)}</title>`)
          .replace(/((?:property="og:title"|property="og:description"|name="description") content=")[^"]*/g, (_, a) => a + esc(a.includes("title") ? title : text)));
      };
      writeFileSync(`${out}/404.html`, html);
      rmSync(`${out}/pages.html`);
      page("essays", "Essays by E-Yong Lee", "Thoughts on building, creating, and figuring things out.");
      for (const e of essays) page(`essays/${e.id}`, e.title, e.excerpt);
    },
  };
}
