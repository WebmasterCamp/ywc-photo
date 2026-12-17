import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Every page is dynamic (reads the DB per request), so no ISR store is needed.
export default defineCloudflareConfig({});
