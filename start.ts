// Runs the game while developing. If a port is busy, it tries the next one.
import page from "./index.html";

const first = Number(process.env.PORT) || 4945;
for (let port = first; ; port++) {
  try {
    const server = Bun.serve({ port, development: true, routes: { "/": page } });
    console.log(`Bonefire is running at http://localhost:${server.port}`); break;
  } catch (e) { if ((e as { code?: string }).code !== "EADDRINUSE" || port >= first + 50) throw e; }
}
