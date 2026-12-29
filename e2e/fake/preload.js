// Se carga en el servidor con NODE_OPTIONS=--require, solo en las pruebas
const { handle } = require('./apis');
const real = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const fake = handle(String(input?.url ?? input));
  return fake ? Response.json(fake.body, { status: fake.status }) : real(input, init);
};
console.log('APIs externas simuladas');
