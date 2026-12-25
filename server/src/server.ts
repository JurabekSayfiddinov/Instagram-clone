import "dotenv/config";
import app from "./app.js";
import { cleanExpiredMoments } from "./services/moment.service.js";

const PORT = Number(process.env.PORT) || 4000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

const runCleanup = async () => {
  try {
    await cleanExpiredMoments();
  } catch (error) {
    console.error("Failed to clean expired moments", error);
  }
};

setInterval(() => void runCleanup(), 60 * 60 * 1_000).unref();
