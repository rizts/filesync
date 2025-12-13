require('dotenv').config();
const http = require('http');

// Configuration from environment variables
const SERVER_HOST = process.env.SERVER_HOST || process.env.HOST || 'localhost';
const SERVER_PORT = process.env.SERVER_PORT || process.env.PORT || 3000;
const BASE_URL = `http://${SERVER_HOST}:${SERVER_PORT}`;

function log(message) {
  console.log(`${message}`);
}

// Make HTTP request
function makeRequest(path, method = 'GET', data = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: SERVER_HOST,
      port: SERVER_PORT,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    const req = http.request(options, (res) => {
      let body = '';

      res.on('data', (chunk) => {
        body += chunk;
      });

      res.on('end', () => {
        try {
          const response = JSON.parse(body);
          resolve({ status: res.statusCode, data: response });
        } catch (error) {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    if (data) {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

// List connected clients
async function listClients() {
  try {
    log('Fetching connected clients...', 'cyan');
    const response = await makeRequest('/api/clients');

    if (response.status === 200) {
      const { clients, count } = response.data;

      if (count === 0) {
        log('\nNo clients connected', 'yellow');
      } else {
        log(`\nConnected Clients (${count}):`, 'green');
        clients.forEach((clientId, index) => {
          log(`  ${index + 1}. ${clientId}`, 'blue');
        });
      }
    } else {
      log(`Error: ${response.data.error || 'Unknown error'}`, 'red');
    }
  } catch (error) {
    log(`Failed to connect to server: ${error.message}`, 'red');
    log(`Make sure server is running at ${BASE_URL}`, 'yellow');
  }
}

// Download file from client
async function downloadFile(clientId) {
  try {
    log(`Requesting file from client: ${clientId}`, 'cyan');
    
    const response = await makeRequest('/api/download', 'POST', { clientId });

    if (response.status === 200) {
      const { filename, path: filePath, size } = response.data;
      log('\n✓ File downloaded successfully!', 'green');
      log(`  Filename: ${filename}`, 'blue');
      log(`  Size: ${(size / 1024 / 1024).toFixed(2)} MB`, 'blue');
      log(`  Saved to: ${filePath}`, 'blue');
    } else if (response.status === 404) {
      log(`\nError: Client '${clientId}' is not connected`, 'red');
      log('Use "node cli.js list" to see available clients', 'yellow');
    } else {
      log(`\nError: ${response.data.error || 'Unknown error'}`, 'red');
    }
  } catch (error) {
    log(`Failed to download file: ${error.message}`, 'red');
    log(`Make sure server is running at ${BASE_URL}`, 'yellow');
  }
}

// Show help
function showHelp() {
  log('\nFile Transfer CLI', 'cyan');
  log('\nUsage:', 'green');
  log('  node cli.js <command> [options]');
  
  log('\nCommands:', 'green');
  log('  list              List all connected clients');
  log('  download <id>     Download file from specified client');
  log('  help              Show this help message');
  
  log('\nExamples:', 'green');
  log('  node cli.js list');
  log('  node cli.js download restaurant-001');
  
  log('\nConfiguration:', 'green');
  log(`  Server: ${BASE_URL}`);
  log('  Configure via .env file or environment variables:');
  log('    SERVER_HOST or HOST (default: localhost)');
  log('    SERVER_PORT or PORT (default: 3000)');
  
  log('\n');
}

// Main
async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === 'help') {
    showHelp();
    return;
  }

  switch (command) {
    case 'list':
      await listClients();
      break;

    case 'download':
      const clientId = args[1];
      if (!clientId) {
        log('Error: Client ID is required', 'red');
        log('Usage: node cli.js download <client-id>', 'yellow');
        process.exit(1);
      }
      await downloadFile(clientId);
      break;

    default:
      log(`Unknown command: ${command}`, 'red');
      log('Use "node cli.js help" for usage information', 'yellow');
      process.exit(1);
  }
}

main().catch(error => {
  log(`Fatal error: ${error.message}`, 'red');
  process.exit(1);
});
