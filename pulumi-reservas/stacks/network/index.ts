/**
 * ============================================================
 * WHY THIS NETWORK STACK EXISTS (IMPORTANT CONTEXT)
 * ============================================================
 *
 * Even though this project is mostly serverless (Lambda, API Gateway),
 * we intentionally create a VPC and subnets because:
 *
 * 1) Amazon RDS (PostgreSQL) REQUIRES a VPC
 *    - RDS databases cannot exist outside a VPC.
 *    - This project stores reservations in PostgreSQL, so a VPC
 *      is mandatory, not optional.
 *
 * 2) Security and real-world architecture
 *    - The database must NOT be exposed to the public internet.
 *    - Private subnets allow RDS to be isolated and protected.
 *    - Only Lambdas inside the VPC will be able to access the DB.
 *
 * 3) Lambdas + RDS = VPC integration
 *    - Any Lambda that connects to RDS must run inside the same VPC.
 *    - This is standard production architecture in AWS.
 *
 * 4) This does NOT mean we are using EC2 instances
 *    - AWS groups networking resources (VPC, Subnets, Route Tables,
 *      Internet Gateways, Security Groups) under the EC2 API.
 *    - Using aws.ec2.* here is ONLY for networking, not servers.
 *
 * 5) Cost control (Free Tier friendly)
 *    - We intentionally do NOT create:
 *        - NAT Gateway (expensive)
 *        - Load Balancers (ALB)
 *        - EC2 instances
 *
 * In short:
 * This stack defines the "ground" where the backend lives.
 * Without it, a secure RDS-based architecture is impossible.
 */

import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

/**
 * =========================
 * VPC
 * =========================
 */
const vpc = new aws.ec2.Vpc("reservas-vpc", {
  cidrBlock: "10.0.0.0/16",
  enableDnsHostnames: true,
  enableDnsSupport: true,
});

/**
 * =========================
 * Public Subnet
 * =========================
 */
const publicSubnet = new aws.ec2.Subnet("public-subnet", {
  vpcId: vpc.id,
  cidrBlock: "10.0.1.0/24",
  mapPublicIpOnLaunch: true,
  availabilityZone: "us-east-1a",
});

/**
 * =========================
 * Private Subnet
 * =========================
 */
const privateSubnet = new aws.ec2.Subnet("private-subnet", {
  vpcId: vpc.id,
  cidrBlock: "10.0.2.0/24",
  availabilityZone: "us-east-1a",
});

/**
 * =========================
 * Private Subnet (AZ 2)
 * =========================
 */
const privateSubnet2 = new aws.ec2.Subnet("private-subnet-2", {
  vpcId: vpc.id,
  cidrBlock: "10.0.3.0/24", // NO debe solaparse
  availabilityZone: "us-east-1b",
});

/**
 * =========================
 * Internet Gateway
 * =========================
 */
const igw = new aws.ec2.InternetGateway("igw", {
  vpcId: vpc.id,
});

/**
 * =========================
 * Route Table (public)
 * =========================
 */
const publicRouteTable = new aws.ec2.RouteTable("public-rt", {
  vpcId: vpc.id,
  routes: [
    {
      cidrBlock: "0.0.0.0/0",
      gatewayId: igw.id,
    },
  ],
});

/**
 * =========================
 * Route Table Association
 * =========================
 */
new aws.ec2.RouteTableAssociation("public-rt-assoc", {
  subnetId: publicSubnet.id,
  routeTableId: publicRouteTable.id,
});

/**
 * =========================
 * Stack Outputs
 * =========================
 */
export const vpcId = vpc.id;
export const publicSubnetId = publicSubnet.id;
export const privateSubnetId = privateSubnet.id;
export const privateSubnetId2 = privateSubnet2.id;