import Redis from "ioredis";
import {deletePod} from "../kubernetes/pod.js";
import {deleteService} from "../kubernetes/service.js";

const redis = new Redis(process.env.REDIS_URL);

const subscriber = new Redis(process.env.REDIS_URL);

export async function createSandboxKey(sandboxId) {
  await redis.set(
    `sandbox:${sandboxId}`,
    JSON.stringify({ status: "active" }),
    "EX",
    120,
  ); // Set expiration to 2 mins
}

subscriber.config("SET", "notify-keyspace-events", "Ex");

subscriber.subscribe("__keyevent@0__:expired");

subscriber.on("message", async (channel, key) => {
  console.log(`Key expired: ${key}`);

  /**
   * Key expired: sandbox:01a278db-4559-7394-bba8-6ac896ae92a8
   */
  const sandboxId = key.split(":")[1];

  // Delete the associated pod and service
  await deletePod(sandboxId);
  await deleteService(sandboxId);
});

export default redis;
export { subscriber };
