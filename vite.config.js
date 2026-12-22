import { api } from "./api.mjs";
export default {
  server: {
    fs: {
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.private/**"],
    },
  },
  plugins: [
    {
      name: "rooms",
      configureServer(server) {
        server.middlewares.use(api);
      },
      configurePreviewServer(server) {
        server.middlewares.use(api);
      },
    },
  ],
};
