import mongoose from "mongoose";
import app from "./app";
import { config } from "./config";
import { startNudgeJob } from "./jobs/nudge";

mongoose.connect(config.mongoUri)
  .then(() => { app.listen(config.port, () => console.log(`ContextContacts API listening on ${config.port}`)); startNudgeJob(); })
  .catch((error) => {
    console.error("Could not connect to MongoDB", error);
    process.exit(1);
  });
