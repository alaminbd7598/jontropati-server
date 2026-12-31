import { z } from "zod";

const schema = z.object({
  MONGODB_URI: z.string().min(1),
  DB_NAME: z.string().default("jontropati"),
  CLIENT_URL: z.string().default("http://localhost:3000"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  ADMIN_EMAIL: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
  DEMO_PASSWORD: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  PORT: z.coerce.number().default(5000),
});

export type Env = z.infer<typeof schema>;
let cached: Env | undefined;

/** Read lazily, so a missing value gives a clear API error instead of a crashed deployment. */
export function env(): Env {
  if (cached) return cached;
  const filled = Object.fromEntries(
    Object.entries(process.env).map(([k, v]) => [k, v?.trim() || undefined]),
  );
  const result = schema.safeParse(filled);
  if (!result.success) {
    const names = result.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Missing or invalid environment variables: ${names}`);
  }
  cached = { ...result.data, CLIENT_URL: result.data.CLIENT_URL.replace(/\/+$/, "") };
  return cached;
}
