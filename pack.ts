// Packs the finished game into one file, dist/bonefire.html, that opens without a server.
const type: Record<string, string> = { png: "image/png", ttf: "font/ttf", woff2: "font/woff2", woff: "font/woff" }, files = [...new Bun.Glob("*").scanSync("dist")], b64 = async (f: string) => `data:${type[f.split(".").pop()!]};base64,${Buffer.from(await Bun.file("dist/" + f).arrayBuffer()).toString("base64")}`;
let html = await Bun.file("dist/index.html").text(), js = await Bun.file("dist/" + files.find(f => f.endsWith(".js"))).text(), css = await Bun.file("dist/" + files.find(f => f.endsWith(".css"))).text();
for (const f of files.filter(f => type[f.split(".").pop()!])) { const d = await b64(f); for (const k of ["./" + f, "/" + f]) { js = js.replaceAll(k, () => d); css = css.replaceAll(k, () => d); html = html.replaceAll(k, () => d); } }
html = html.replace(/<link[^>]*stylesheet[^>]*>/, () => `<style>${css}</style>`).replace(/<script[^>]*src=[^>]*><\/script>/, "").replace("</body>", () => `<script type="module">${js.replaceAll("</script", "<\\/script")}</script></body>`);
await Bun.write("dist/bonefire.html", html);
