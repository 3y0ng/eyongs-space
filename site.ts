// Build glue. index.html is the town. pages.html is the React app for essays, and it also
// answers every other address (GitHub Pages serves it as 404.html).
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { Connect, Plugin } from "vite";
import { places } from "./src/town/data";
import { essays } from "./src/data/essays";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// The plain page: everything in the town as ordinary text, for people in a hurry, search engines and screen readers.
// A picture of the town stays beside the words, and src/town/plain.js moves it to whichever building you're reading about.
const buildings = ["curilo", "studio", "lee", "pyreel", "footlib", "groundwork", "eyongdj", "treehouse", "grandpa", "givemap"];
// Where a building sits in public/town-map.webp, in percent. The picture is taken from (0, 70, 58) looking at (0, 0, 1), 80 tiles wide.
const spot = (id: string) => { const p = places.find((x) => x.id === id)!; return [50 + p.x * 1.25, 50 + ((p.z - 1) * 0.7754 - p.h! * 0.2526) / 0.6].map((n) => +n.toFixed(1)); };
function plainPage() {
  const at = (id: string) => `data-x="${spot(id)[0]}" data-y="${spot(id)[1]}"`;
  const item = (id: string) => {
    const p = places.find((x) => x.id === id)!;
    const facts = p.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("");
    return `<section id="about-${id}" ${at(id)}${id === "curilo" ? ' data-zoom="1.9"' : ""}><h2>${esc(p.name)}</h2><p>${esc(p.text)}</p>${facts && `<dl>${facts}</dl>`}${p.link ? `<a class="go" href="${p.link[1]}">${esc(p.link[0])}</a>` : ""}</section>`;
  };
  const pins = [...buildings, "library"].map((id) => `<a href="#about-${id}" aria-label="${esc(places.find((x) => x.id === id)!.name)}" style="left:${spot(id)[0]}%;top:${spot(id)[1]}%"></a>`).join("");
  const list = essays.map((e) => `<li><a href="/essays/${e.id}/">${esc(e.title)}</a><p>${esc(e.excerpt)}</p></li>`).join("");
  return `<div class="view"><button id="back" class="btn">Back to the town</button><nav class="isle" aria-label="Projects on the map"><img src="/town-map.webp" width="2400" height="1800" loading="lazy" alt="The town seen from above">${pins}</nav></div>
<div class="words"><header data-x="50" data-y="49" data-zoom="1"><h1>E-Yong Lee</h1>
<p>I make Curilo Pocket, a games console that teaches kids maths, reading and coding. Before that I built a tutoring company from my living room to four locations.</p>
<p><a href="https://github.com/3y0ng">GitHub</a>, <a href="https://www.linkedin.com/in/e-yong-lee/">LinkedIn</a></p></header>
${buildings.map(item).join("\n")}
<section id="about-library" ${at("library")}><h2>Essays</h2><ul>${list}</ul></section>
<section ${at("library")}><form id="news" class="news"><label for="email">Newsletter</label><p>hear my occasional thoughts on building.</p>
<div><input id="email" name="email" type="email" required autocomplete="email" placeholder="you@email.com"><button class="btn">Subscribe</button></div><output></output></form></section></div>`;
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
