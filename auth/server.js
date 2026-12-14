import app from "./src/app.js";
import "dotenv/config";
import connectDB from "./src/config/db.js";
import dns from "dns";

dns.setServers(["8.8.8.8", "1.1.1.1"]);

const PORT = process.env.PORT || 3000;

connectDB();

app.listen(PORT, () => {
  console.log(`Auth server is running on port ${PORT}`);
});
