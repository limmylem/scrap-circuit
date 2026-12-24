import { serve, PORT } from './server.js';
const s = await serve({ port: +process.env.PORT || PORT }); console.log(`Scrap Circuit race server on port ${s.port}`);
for (const k of ['SIGINT', 'SIGTERM']) process.on(k, () => { s.close(); process.exit(0); });
