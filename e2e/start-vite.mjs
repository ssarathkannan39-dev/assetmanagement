import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { createServer } from 'vite';

const pidFile = process.env.PLAYWRIGHT_CLIENT_PID_FILE;
if (pidFile) {
  fs.mkdirSync(path.dirname(pidFile), { recursive: true });
  fs.writeFileSync(pidFile, String(process.pid));
  process.on('exit', () => {
    try { fs.unlinkSync(pidFile); } catch (error) {
      if (error.code !== 'ENOENT') process.stderr.write(`Could not remove E2E PID file: ${error.message}\n`);
    }
  });
}

const server = await createServer({
  configFile: path.resolve('vite.config.js'),
  server: {
    host: '127.0.0.1',
    port: Number(process.env.E2E_CLIENT_PORT || 5174),
  },
});
await server.listen();
