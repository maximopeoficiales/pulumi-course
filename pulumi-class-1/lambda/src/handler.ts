export const handler = async () => {
  console.log("Lambda ejecutada con TS 🚀");

  return {
    statusCode: 200,
    body: JSON.stringify({
      message: "Hola desde Lambda con TypeScript + Pulumi 🚀",
    }),
  };
};