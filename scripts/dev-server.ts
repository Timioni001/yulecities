// Local stand-in for Netlify Server: same app, listening on a port.
import { createApp } from '../server/app.ts';

const port = Number(process.env.YULE_SERVER_PORT ?? 8787);
const { server, shutdown } = await createApp({ env: process.env, geo: () => ({ city: process.env.YULE_FAKE_CITY }) });
server.listen(port, () => console.log(`[yule] server on http://localhost:${port}`));

const stop = async () => {
  await shutdown();
  server.close();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
