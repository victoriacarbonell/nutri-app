import app from "./app";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db } from "@workspace/db";
import { logger } from "./lib/logger";
import { MIGRATIONS_DIR } from "./lib/paths";

// 8080 by default for local development; in production the host sets it.
const rawPort = process.env["PORT"] ?? "8080";

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function main() {
  // On a host there's no one to run `pnpm db:migrate`, so with
  // RUN_MIGRATIONS=true the server applies pending migrations before it starts
  // listening. It's safe to run on every start: applied ones are skipped.
  if (process.env.RUN_MIGRATIONS === "true") {
    logger.info({ dir: MIGRATIONS_DIR }, "Applying database migrations");
    await migrate(db, { migrationsFolder: MIGRATIONS_DIR });
  }

  app.listen(port, (err) => {
    if (err) {
      logger.error({ err }, "Error listening on port");
      process.exit(1);
    }

    logger.info({ port }, "Server listening");
  });
}

main().catch((err) => {
  logger.error({ err }, "Error starting server");
  process.exit(1);
});
