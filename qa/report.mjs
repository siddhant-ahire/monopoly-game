import { writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
const escape = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
export function report(out, results, complete = false, folder = ".") {
  writeFileSync(join(out, "results.json"), JSON.stringify(results, null, 2));
  const passed = results.filter((r) => r.ok).length;
  const rules = results.find((r) => r.name === "Rules and API");
  const count = rules?.log.match(/^# pass (\d+)$/m)?.[1];
  const screenshots = complete
    ? readdirSync(join(out, folder)).filter((f) => /^[\w-]+\.png$/.test(f))
    : [];
  const duration = results.reduce((s, r) => s + r.seconds, 0).toFixed(1);
  const rows = results
    .map((r) => {
      const title =
        r.name + (r === rules && count ? " · " + count + " tests passed" : "");
      const log = r.log || "Completed without errors.";
      return `<details ${r.ok ? "" : "open"}><summary><b class="${r.ok ? "" : "fail"}">${r.ok ? "PASS" : "FAIL"}</b> · ${escape(title)} <span>${r.seconds}s</span></summary><pre>${escape(log)}</pre></details>`;
    })
    .join("");
  writeFileSync(
    join(out, "index.html"),
    `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mumbai Tycoon QA</title>
<style>
body{font:16px/1.5 system-ui;background:#f6f4eb;color:#123d40;margin:4% auto;padding:0 4%;max-width:900px}
details{background:white;border-radius:12px;margin:10px 0;padding:16px}
summary{cursor:pointer}b,a{color:#087459}b.fail{color:#bf1930}
span{float:right;color:#506466}pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:60vh;overflow:auto}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}
img{width:100%;height:150px;object-fit:contain;background:#143e43;border-radius:10px}
</style>
<h1>Mumbai Tycoon · QA</h1>
${new Date().toISOString()} · ${duration}s
<h2>${complete ? "" : "In progress · "}${passed}/${results.length} groups passed</h2>
${rows}
<p>Local test accounts and synthetic media. Mobile WebKit runs in a simulated viewport. Physical speakers, cameras, certificate installation and cross-network calls are outside this run.</p>
<a href="results.json">JSON results</a>
${screenshots.length ? "<h2>Browser captures</h2>" : ""}
<section>${screenshots.map((f) => `<a href="${folder}/${f}"><img loading="lazy" src="${folder}/${f}" alt="${f}">${f.slice(0, -4)}</a>`).join("")}</section></html>`,
  );
}
