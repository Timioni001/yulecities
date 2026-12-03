// Sleigh Street on Netlify Server.
//
// One long-running Node process owns every room: the draft, the market
// clock, gifts, scoring and the Krampus agent loop. Clients talk to it over
// a WebSocket at /ws. Rooms snapshot to Netlify Blobs every 10s and on
// shutdown, so a restart or scale-to-zero does not wipe a live match.
//
// Netlify Server hosts a default-exported Node http.Server that does not
// call listen(): requests go to it and WebSockets arrive on its `upgrade`
// event (docs.netlify.com/build/server/api).

import { onShutdown, type Config } from '@netlify/server';
import { createApp } from '../../game/app.ts';

const { server, manager } = await createApp(process.env);

onShutdown(async () => {
  // Save every room, then close sockets with 1012 so clients reconnect
  // straight away to the next instance.
  await manager.shutdown();
});

export const config: Config = {
  path: ['/api/*', '/ws'],
  // One instance keeps every room in one process (the Free plan max).
  scale: { max: 1 },
};

export default server;
