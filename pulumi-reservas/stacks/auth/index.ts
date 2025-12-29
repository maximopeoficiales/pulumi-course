import * as aws from "@pulumi/aws";

/**
 * ============================================================
 * AUTH STACK (COGNITO)
 * ============================================================
 *
 * This stack defines authentication for the reservations platform.
 *
 * Why Cognito?
 * - Fully managed authentication
 * - No password handling in Lambdas
 * - Free Tier friendly
 * - Native integration with API Gateway
 *
 * This stack does NOT require a VPC.
 */

/**
 * =========================
 * Cognito User Pool
 * =========================
 */
const userPool = new aws.cognito.UserPool("reservas-user-pool", {
  name: "reservas-user-pool",

  // Users log in with email
  usernameAttributes: ["email"],

  // Email must be unique
  autoVerifiedAttributes: ["email"],

  passwordPolicy: {
    minimumLength: 8,
    requireLowercase: true,
    requireUppercase: true,
    requireNumbers: true,
    requireSymbols: false,
  },
});

/**
 * =========================
 * Cognito App Client
 * =========================
 */
const userPoolClient = new aws.cognito.UserPoolClient(
  "reservas-user-pool-client",
  {
    userPoolId: userPool.id,
    generateSecret: false, // for frontend / public clients

    explicitAuthFlows: [
      "ALLOW_USER_PASSWORD_AUTH",
      "ALLOW_REFRESH_TOKEN_AUTH",
      "ALLOW_USER_SRP_AUTH",
    ],
  }
);

/**
 * =========================
 * Stack Outputs
 * =========================
 */
export const userPoolId = userPool.id;
export const userPoolClientId = userPoolClient.id;