import { ReplitConnectors } from "@replit/connectors-sdk";
import { createClient } from "@replit/revenuecat-sdk/client";

export async function getUncachableRevenueCatClient() {
  const connectors = new ReplitConnectors();

  // Use the Replit connectors proxy to make RevenueCat API calls.
  // The proxy injects auth headers automatically.
  const client = createClient({
    baseUrl: "https://api.revenuecat.com/v2",
    // Override the fetch function to route all requests through the Replit proxy
    fetch: async (request: Request) => {
      const url = new URL(request.url);
      const path = url.pathname + url.search;
      const body = request.method !== "GET" && request.method !== "HEAD"
        ? await request.text()
        : undefined;

      const headers: Record<string, string> = {};
      request.headers.forEach((value, key) => {
        if (key.toLowerCase() !== "authorization") {
          headers[key] = value;
        }
      });

      const response = await connectors.proxy("revenuecat", path, {
        method: request.method,
        headers,
        ...(body ? { body } : {}),
      });

      return response;
    },
  });

  return client;
}
