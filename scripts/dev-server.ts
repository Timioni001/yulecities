// Local stand-in for Netlify Server: same app, listening on a port.
// `netlify dev` (CLI 27.17+, Node 24) runs netlify/server/index.ts directly.
import { createApp } from '../game/app.ts';

const port = Number(process.env.SLEIGH_SERVER_PORT ?? 8787);
const { server, manager } = await createApp(process.env);
server.listen(port, () => console.log(`[sleigh] server on http://localhost:${port}`));

const stop = async () => {
  await manager.shutdown();
  server.close();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
