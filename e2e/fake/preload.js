// Se carga en el servidor con NODE_OPTIONS=--require, solo en las pruebas
const { handle } = require('./apis');
const real = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const fake = handle(String(input?.url ?? input));
  if (!fake) return real(input, init);
  return fake.raw ? new Response(fake.raw, { status: fake.status }) : Response.json(fake.body, { status: fake.status });
};
console.log('APIs externas simuladas');
