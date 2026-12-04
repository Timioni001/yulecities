// YuleCities on Netlify Server.
//
// One long-running Node process runs every page as a live room over a
// WebSocket at /ws (who's here, hit counter, guestbook, snowballs, sparkles,
// ring traffic) and streams new pages from the AI Gateway over SSE.
// Pages, guestbooks and hits persist in Netlify Blobs.
//
// Netlify Server hosts a default-exported Node http.Server that does not
// call listen(): requests go to it and WebSockets arrive on its `upgrade`
// event (docs.netlify.com/build/server/api). Visitor cities come from
// getContext().geo.

import { getContext, onShutdown, type Config } from '@netlify/server';
import { createApp } from '../../server/app.ts';

const { server, shutdown } = await createApp({
  env: process.env,
  geo: () => {
    try {
      const ctx = getContext();
      return { city: ctx?.geo?.city ?? undefined, ip: ctx?.ip ?? undefined };
    } catch {
      return {};
    }
  },
});

onShutdown(async () => {
  // Write pending hit counts, then close sockets with 1012 so clients
  // reconnect straight away to the next instance.
  await shutdown();
});

export const config: Config = {
  path: ['/api/*', '/ws'],
  // One instance keeps every room in one process (the Free plan max).
  scale: { max: 1 },
};

export default server;
