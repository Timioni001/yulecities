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

import { getContext, onHealthCheck, onShutdown, onStart, type Config } from '@netlify/server';
import { createApp } from '../../server/app.ts';

const { server, shutdown, proof, hub, store } = await createApp({
  env: process.env,
  // What Netlify knows about this request, shown on /proof. No IP addresses.
  context: () => {
    try {
      const ctx = getContext();
      return {
        region: ctx?.server?.region,
        deployId: ctx?.deploy?.id,
        deployContext: ctx?.deploy?.context,
        published: ctx?.deploy?.published,
        requestId: ctx?.requestId,
        siteName: ctx?.site?.name,
        city: ctx?.geo?.city,
        country: ctx?.geo?.country?.name,
      };
    } catch {
      return {};
    }
  },
  geo: () => {
    try {
      const ctx = getContext();
      return { city: ctx?.geo?.city ?? undefined, ip: ctx?.ip ?? undefined };
    } catch {
      return {};
    }
  },
});

// Runs after this file loads and before the instance takes traffic. The
// store is already loaded from Netlify Blobs by then, so the first visitor
// never waits on a cold read.
onStart(() => {
  proof.markStarted();
});

// Tells the platform how busy this instance is, in terms only we know about:
// open sockets and live rooms. Shown on /proof as "health checks answered".
onHealthCheck(
  () => {
    proof.markHealth();
    return {
      utilization: { sockets: Math.min(1, hub.surfers / 2000) },
      namedMetrics: { sockets: hub.surfers, rooms: hub.roomCount, pages: store.size },
    };
  },
  { interval: 5_000 },
);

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
