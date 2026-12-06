// Settings for running Next.js on Cloudflare Workers (via OpenNext).
// We don't use page caching (ISR) yet, so no R2 bucket is needed. That keeps
// the Cloudflare account on the free plan with no card on file.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({});
