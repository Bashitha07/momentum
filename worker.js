// Serve the built static assets for the Momentum app.
// Freebuff Sites injects env.ASSETS for the files in the assets directory.
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  },
};