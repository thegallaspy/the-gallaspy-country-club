/**
 * Server-only Square merchant configuration shared by all checkout categories.
 * Never serialize the returned access token or configuration to a client.
 */
export function getSquarePaymentConfig() {
  const accessToken = process.env.SQUARE_ACCESS_TOKEN;
  const locationId = process.env.SQUARE_LOCATION_ID;
  const environment = process.env.SQUARE_ENVIRONMENT ?? "sandbox";
  if (!accessToken || !locationId) throw new Error("Square configuration incomplete");
  if (environment !== "production" && environment !== "sandbox") throw new Error("Invalid Square environment");
  const deployedProduction = process.env.VERCEL_ENV === "production";
  if (deployedProduction && environment !== "production") throw new Error("Production requires live Square configuration");
  if (environment === "production" && !deployedProduction) throw new Error("Live Square credentials cannot be used outside production");
  if (process.env.NEXT_PUBLIC_SQUARE_ENVIRONMENT && process.env.NEXT_PUBLIC_SQUARE_ENVIRONMENT !== environment) throw new Error("Square client and server environments differ");
  if (process.env.NEXT_PUBLIC_SQUARE_LOCATION_ID && process.env.NEXT_PUBLIC_SQUARE_LOCATION_ID !== locationId) throw new Error("Square client and server locations differ");
  return {
    accessToken, locationId, environment,
    baseUrl: environment === "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com",
    apiVersion: "2026-07-15",
  } as const;
}
