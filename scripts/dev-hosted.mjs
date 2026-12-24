// `next dev` against the hosted project. The values go into process.env, which wins
// over .env.local. Not `node --env-file`: Next copies that flag into NODE_OPTIONS,
// where Node rejects it.
process.loadEnvFile(".env.hosted.local");
process.argv.splice(2, 0, "dev");
await import("next/dist/bin/next");
