/**
 * ARQUITECTURA DE LA APLICACIÓN
 * ==============================
 * 
 * Esta infraestructura despliega una aplicación serverless completa en AWS que incluye:
 * 
 * 1. S3 BUCKET:
 *    - Almacenamiento de objetos con controles de seguridad
 *    - Configurado para bloquear acceso público
 *    - Control de propiedad de objetos
 * 
 * 2. LAMBDA FUNCTION:
 *    - Función serverless que ejecuta código Node.js
 *    - Rol IAM con permisos básicos de ejecución
 *    - Handler simple que retorna un mensaje JSON
 * 
 * 3. API GATEWAY (HTTP API):
 *    - API HTTP v2 (más económica y rápida que REST API)
 *    - Endpoint GET /hello que invoca la función Lambda
 *    - Integración tipo AWS_PROXY para transparencia en request/response
 *    - Stage con auto-deploy habilitado
 * 
 * FLUJO DE DATOS:
 * Usuario → API Gateway (GET /hello) → Lambda Function → Response JSON
 * 
 * RECURSOS CREADOS:
 * - 1 S3 Bucket con configuraciones de seguridad
 * - 1 Lambda Function con su código empaquetado
 * - 1 IAM Role con políticas para Lambda
 * - 1 API Gateway HTTP API con ruta e integración
 * - 1 Lambda Permission para permitir invocación desde API Gateway
 */

import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

// ============================================================================
// S3 BUCKET - ALMACENAMIENTO
// ============================================================================

// Crear un bucket S3 para almacenamiento de objetos
// Los buckets S3 son el servicio de almacenamiento de objetos de AWS
const bucket = new aws.s3.Bucket("class1-bucket");

// Configura quién es el propietario de los objetos cargados al bucket
new aws.s3.BucketOwnershipControls("class1-bucket-ownership-controls", {
  bucket: bucket.id, // Referencia al bucket creado arriba
  rule: {
    // BucketOwnerPreferred: El propietario del bucket será el dueño de los objetos,
    // incluso si otros usuarios los cargan
    objectOwnership: "BucketOwnerPreferred",
  },
});

// Configura las reglas de bloqueo de acceso público para mayor seguridad
new aws.s3.BucketPublicAccessBlock("class1-bucket-public-access", {
  bucket: bucket.id, // Referencia al bucket al que aplicar estas reglas
  blockPublicAcls: true, // Bloquea la creación de nuevas ACLs (Access Control Lists) públicas
  blockPublicPolicy: true, // Bloquea la creación de nuevas políticas de bucket públicas
  ignorePublicAcls: true, // Ignora todas las ACLs públicas existentes en el bucket
  restrictPublicBuckets: true, // Restringe el acceso público al bucket y sus objetos
});


// ============================================================================
// IAM ROLE - PERMISOS PARA LAMBDA
// ============================================================================

// Crear un rol IAM para la función Lambda
// Los roles IAM definen qué permisos tiene un servicio de AWS
const lambdaRole = new aws.iam.Role("class2-lambda-role", {
  // Política de confianza: permite que el servicio Lambda asuma este rol
  assumeRolePolicy: aws.iam.assumeRolePolicyForPrincipal({
    Service: "lambda.amazonaws.com", // Solo el servicio Lambda puede usar este rol
  }),
});

// Adjuntar una política administrada al rol
// AWSLambdaBasicExecutionRole permite a Lambda escribir logs en CloudWatch
new aws.iam.RolePolicyAttachment("class2-lambda-basic-exec", {
  role: lambdaRole.name, // Rol al que adjuntar la política
  policyArn: aws.iam.ManagedPolicy.AWSLambdaBasicExecutionRole, // Política administrada por AWS
});

// ============================================================================
// LAMBDA FUNCTION - LÓGICA DE NEGOCIO
// ============================================================================

// Crear la función Lambda que ejecutará nuestro código
// Lambda es un servicio de computación serverless - no necesitas gestionar servidores
const lambda = new aws.lambda.Function("class2-hello-lambda", {
  runtime: "nodejs18.x", // Versión del runtime de Node.js
  handler: "handler.handler", // Archivo y función a ejecutar (archivo.función)
  role: lambdaRole.arn, // ARN del rol IAM con los permisos necesarios
  timeout: 10, // Tiempo máximo de ejecución en segundos
  memorySize: 128, // Memoria asignada en MB (128 MB es el mínimo)
  code: new pulumi.asset.AssetArchive({
    // Empaquetar el código de la carpeta ./lambda
    ".": new pulumi.asset.FileArchive("./lambda/dist"),
  }),
});

// ============================================================================
// API GATEWAY - ENDPOINT HTTP
// ============================================================================

// Crear una HTTP API (v2) de API Gateway
// HTTP APIs son más económicas y tienen menor latencia que las REST APIs
const api = new aws.apigatewayv2.Api("class2-http-api", {
  protocolType: "HTTP", // Protocolo HTTP (más simple y económico que REST)
});

// Configurar la integración entre API Gateway y Lambda
// Esta integración define cómo API Gateway se comunica con Lambda
const integration = new aws.apigatewayv2.Integration("class2-integration", {
  apiId: api.id, // Referencia a la API creada arriba
  integrationType: "AWS_PROXY", // Modo proxy: Lambda recibe el request completo y controla el response
  integrationUri: lambda.arn, // ARN de la función Lambda a invocar
  payloadFormatVersion: "2.0", // Versión 2.0 del formato de payload (más simple que 1.0)
});

// Definir una ruta específica en la API
// Esta ruta mapea el endpoint GET /hello a la integración de Lambda
new aws.apigatewayv2.Route("class2-route", {
  apiId: api.id, // API a la que pertenece esta ruta
  routeKey: "GET /hello", // Método HTTP y path del endpoint
  target: pulumi.interpolate`integrations/${integration.id}`, // Integración que maneja esta ruta
});

// Crear un stage para la API
// Los stages permiten tener diferentes versiones del API (dev, prod, etc.)
new aws.apigatewayv2.Stage("class2-stage", {
  apiId: api.id, // API a la que pertenece este stage
  name: "$default", // Nombre del stage ($default es el stage por defecto)
  autoDeploy: true, // Despliega automáticamente los cambios
});

// Otorgar permiso a API Gateway para invocar la función Lambda
// Sin este permiso, API Gateway no tendría autorización para ejecutar Lambda
new aws.lambda.Permission("class2-api-permission", {
  action: "lambda:InvokeFunction", // Acción permitida: invocar la función
  function: lambda.name, // Nombre de la función Lambda
  principal: "apigateway.amazonaws.com", // Servicio que recibe el permiso
  sourceArn: pulumi.interpolate`${api.executionArn}/*/*`, // ARN de la API (cualquier ruta y método)
});

// ============================================================================
// EXPORTACIONES - OUTPUTS DE PULUMI
// ============================================================================

// Exportar el nombre del bucket S3
// Estos outputs son visibles después de ejecutar 'pulumi up' y pueden ser
// utilizados por otros stacks de Pulumi o para referencia manual
export const bucketName = bucket.bucket;

// Exportar la URL del API Gateway
// Esta es la URL pública que los usuarios usarán para llamar a la API
// Ejemplo: https://xxxxxxxxxx.execute-api.us-east-1.amazonaws.com
export const apiUrl = api.apiEndpoint;
export const lambdaName = lambda.name;