import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

/**
 * ============================================================
 * DATA STACK
 * ============================================================
 *
 * This stack is responsible for DATA resources:
 * - PostgreSQL database (RDS)
 * - S3 bucket for files
 * - Secrets stored in SSM Parameter Store
 *
 * It DEPENDS on the network stack.
 */

/**
 * =========================
 * Stack reference: network
 * =========================
 *
 * IMPORTANT:
 * - Pulumi Cloud  → org/project/stack
 * - S3 or local   → project/stack
 */
const networkStack = new pulumi.StackReference(
  "organization/reservas-network/dev"
);

/**
 * =========================
 * Network outputs
 * =========================
 */
const vpcId = networkStack.getOutput("vpcId");
const privateSubnetId = networkStack.getOutput("privateSubnetId");
const privateSubnetId2 = networkStack.getOutput("privateSubnetId2");

/**
 * =========================
 * Security Group (RDS)
 * =========================
 *
 * Allows PostgreSQL access ONLY from inside the VPC.
 */
const dbSecurityGroup = new aws.ec2.SecurityGroup("reservas-db-sg", {
  vpcId,
  description: "Allow PostgreSQL access from internal VPC only",
  ingress: [
    {
      protocol: "tcp",
      fromPort: 5432,
      toPort: 5432,
      cidrBlocks: ["10.0.0.0/16"],
    },
  ],
  egress: [
    {
      protocol: "-1",
      fromPort: 0,
      toPort: 0,
      cidrBlocks: ["0.0.0.0/0"],
    },
  ],
});

/**
 * =========================
 * Subnet Group (private)
 * =========================
 *
 * RDS must live in private subnets.
 */
const dbSubnetGroup = new aws.rds.SubnetGroup("reservas-db-subnet-group", {
  subnetIds: [privateSubnetId,privateSubnetId2],
});

/**
 * =========================
 * Database credentials
 * =========================
 *
 * Stored in SSM Parameter Store (free tier).
 */
const dbUsername = new aws.ssm.Parameter("reservas-db-username", {
  type: "String",
  value: "reservas_user",
});

const dbPassword = new aws.ssm.Parameter("reservas-db-password", {
  type: "SecureString",
  value: "reservas_password_123", // demo only
});

/**
 * =========================
 * RDS PostgreSQL Instance
 * =========================
 *
 * Free Tier friendly configuration.
 */
const db = new aws.rds.Instance("reservas-db", {
  engine: "postgres",
  engineVersion: "15",
  instanceClass: "db.t3.micro",
  allocatedStorage: 20,

  dbSubnetGroupName: dbSubnetGroup.name,
  vpcSecurityGroupIds: [dbSecurityGroup.id],

  dbName: "reservas",
  username: dbUsername.value,
  password: dbPassword.value,

  publiclyAccessible: false,
  skipFinalSnapshot: true,
});

/**
 * =========================
 * S3 Bucket (files)
 * =========================
 *
 * Used for PDFs, receipts, attachments.
 */
const filesBucket = new aws.s3.Bucket("reservas-files", {
  forceDestroy: true,
});

/**
 * =========================
 * Stack outputs
 * =========================
 */
export const dbEndpoint = db.endpoint;
export const dbName = db.dbName;
export const bucketName = filesBucket.bucket;