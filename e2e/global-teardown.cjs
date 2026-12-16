const fs = require('node:fs/promises');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const mongoose = require('../../server/node_modules/mongoose');

async function stopTrackedTestServers() {
  const pidDirectory = path.join(__dirname, '.auth');
  for (const filename of ['api-server.pid', 'vite-server.pid']) {
    const pidPath = path.join(pidDirectory, filename);
    let pid;
    try { pid = Number.parseInt(await fs.readFile(pidPath, 'utf8'), 10); } catch { continue; }
    if (!Number.isInteger(pid) || pid < 1 || pid === process.pid) continue;

    if (process.platform === 'win32') {
      const result = spawnSync('powershell.exe', [
        '-NoProfile', '-NonInteractive', '-Command',
        `Stop-Process -Id ${pid} -Force -ErrorAction SilentlyContinue`,
      ], { encoding: 'utf8' });
      if (result.status !== 0) console.error(`[E2E cleanup] Could not stop test server pid=${pid}: ${result.error?.message || result.stderr?.trim() || result.status}`);
    } else {
      try { process.kill(pid, 'SIGTERM'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
      const deadline = Date.now() + 5000;
      while (Date.now() < deadline) {
        try { process.kill(pid, 0); } catch { break; }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      try { process.kill(pid, 0); process.kill(pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    }
    await fs.rm(pidPath, { force: true });
  }
}

module.exports = async function globalTeardown() {
  try {
    await mongoose.connect(process.env.TEST_MONGO_URI);
    await mongoose.connection.dropDatabase();
  } finally {
    await mongoose.disconnect();
    await stopTrackedTestServers();
    const authDirectory = path.join(__dirname, '.auth');
    const authFiles = [
      'admin.json',
      'asset_manager.json',
      'department_head.json',
      'employee.json',
      'service_technician.json',
      'auditor.json',
      'lifecycle_admin.json',
      'asset_user.json',
      'superadmin.json',
      'roles.json',
      'api-server.pid',
      'vite-server.pid',
    ];
    await Promise.all(authFiles.map((file) => fs.rm(path.join(authDirectory, file), { force: true })));
    await fs.rmdir(authDirectory).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
  }
};
