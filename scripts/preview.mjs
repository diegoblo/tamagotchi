import { createServer } from 'node:http';
import worker from '../dist/server/index.js';
import { handler } from './local.mjs';

const host = '127.0.0.1';
const port = Number(process.env.PORT ?? 4800);
createServer(handler(worker)).listen(port, host, () => process.stdout.write(`Vista previa en http://${host}:${port}\n`));
