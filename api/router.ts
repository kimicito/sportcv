import { createRouter, publicQuery } from "./middleware";
import { portfolioRouter } from "./portfolioRouter";
import { intakeRouter } from "./intakeRouter";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  portfolio: portfolioRouter,
  intake: intakeRouter,
});

export type AppRouter = typeof appRouter;
