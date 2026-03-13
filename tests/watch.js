import { spawn } from 'node:child_process';
import { watch } from 'node:fs';

let serverProcess = null;
let isFirstStart = true;
let restartTimer = null;

function startServer() {
  serverProcess = spawn('node', ['index.js'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      IS_RESTART: isFirstStart ? 'false' : 'true',
    },
  });

  isFirstStart = false;
}

function restartServer(filename) {
  // Debounce restarts
  clearTimeout(restartTimer);

  restartTimer = setTimeout(() => {
    console.log('\x1b[33m📝 Change: %s\x1b[0m', filename);

    if (serverProcess) {
      serverProcess.kill();
    }

    setTimeout(startServer, 100);
  }, 500);
}

// Watch directories
['src', 'routes', 'app', 'bootstrap', 'config'].forEach((dir) => {
  try {
    watch(dir, { recursive: true }, (event, filename) => {
      if (filename?.endsWith('.js')) {
        restartServer(`${dir}/${filename}`);
      }
    });
  } catch (err) {
    // Directory doesn't exist
  }
});

// Watch entry file
watch('index.js', () => restartServer('index.js'));

// Start server
console.log('👀 Watching for changes...\n');
startServer();

// Handle exit
process.on('SIGINT', () => {
  if (serverProcess) serverProcess.kill();
  process.exit(0);
});
