import fs from "node:fs";
import { randomBytes } from "node:crypto";
if (!fs.existsSync(".env"))
  fs.writeFileSync(
    ".env",
    fs.readFileSync(".env.example", "utf8") +
      "\nSESSION_SECRET=" +
      randomBytes(32).toString("hex") +
      "\n",
  );
if (!fs.existsSync("backend/prisma/taskflow.db"))
  fs.closeSync(fs.openSync("backend/prisma/taskflow.db", "ax"));
