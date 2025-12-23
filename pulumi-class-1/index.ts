import * as aws from "@pulumi/aws";

// Create an AWS resource (S3 Bucket)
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

// Export the name of the bucket
export const bucketName = bucket.bucket; // Exporta el nombre del bucket para referencia externa
