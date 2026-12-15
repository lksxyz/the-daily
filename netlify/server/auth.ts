import { drizzleAdapter } from "@better-auth/drizzle-adapter"
import { authSchema, db } from "../../packages/db/src/index.ts"
import { betterAuth } from "better-auth"
import { captcha } from "better-auth/plugins"
import { turnstileSecretKey, turnstileVerifyURL } from "./lib/turnstile.ts"

const turnstileSecret = turnstileSecretKey()

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: ["http://localhost:8888", "http://localhost:5173"],
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: authSchema,
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 120,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
    },
  },
  plugins: turnstileSecret
    ? [
        captcha({
          provider: "cloudflare-turnstile",
          secretKey: turnstileSecret,
          endpoints: ["/sign-in/email"],
          expectedAction: "form",
          siteVerifyURLOverride: turnstileVerifyURL(),
        }),
      ]
    : [],
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    },
  },
})
