// Load environment variables
try {
  require('dotenv').config();
} catch (error) {
  // dotenv not installed, continue with environment variables
}

const http = require('http');

// Configuration from environment variables
const SERVER_HOST = process.env.SERVER_HOST || process.env.HOST || 'localhost';
const SERVER_PORT = process.env.SERVER_PORT || process.env.PORT || 3000;
const BASE_URL = `http://${SERVER_HOST}:${SERVER_PORT}`;

// ANSI color codes
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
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

// List files from client
async function listFiles(clientId) {
  try {
    log(`Requesting file list from client: ${clientId}`, 'cyan');
    
    const response = await makeRequest('/api/list-files', 'POST', { clientId });

    if (response.status === 200) {
      const { files } = response.data;
      
      if (!files || files.length === 0) {
        log('\nNo files found on client', 'yellow');
      } else {
        log(`\nFiles on ${clientId}:`, 'green');
        files.forEach((file, index) => {
          const size = (file.size / 1024 / 1024).toFixed(2);
          const modified = new Date(file.modified).toLocaleString();
          log(`  ${index + 1}. ${file.name}`, 'blue');
          log(`     Size: ${size} MB | Modified: ${modified}`, 'reset');
        });
      }
    } else if (response.status === 404) {
      log(`\nError: Client '${clientId}' is not connected`, 'red');
      log('Use "node cli.js list" to see available clients', 'yellow');
    } else {
      log(`\nError: ${response.data.error || 'Unknown error'}`, 'red');
    }
  } catch (error) {
    log(`Failed to get file list: ${error.message}`, 'red');
    log(`Make sure server is running at ${BASE_URL}`, 'yellow');
  }
}

// Download file from client
async function downloadFile(clientId, filename) {
  try {
    if (!filename) {
      log('Error: filename is required', 'red');
      log('Usage: node cli.js download <client-id> <filename>', 'yellow');
      process.exit(1);
    }

    log(`Requesting file '${filename}' from client: ${clientId}`, 'cyan');
    
    const response = await makeRequest('/api/download', 'POST', { clientId, filename });

    if (response.status === 200) {
      const { filename: downloadedFile, path: filePath, size } = response.data;
      log('\n✓ File downloaded successfully!', 'green');
      log(`  Filename: ${downloadedFile}`, 'blue');
      log(`  Size: ${(size / 1024 / 1024).toFixed(2)} MB`, 'blue');
      log(`  Saved to: ${filePath}`, 'blue');
    } else if (response.status === 404) {
      log(`\nError: Client '${clientId}' is not connected`, 'red');
      log('Use "node cli.js clients" to see available clients', 'yellow');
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
  log('  clients                     List all connected clients');
  log('  files <client-id>           List files on a specific client');
  log('  download <client-id> <file> Download specific file from client');
  log('  help                        Show this help message');
  
  log('\nExamples:', 'green');
  log('  node cli.js clients');
  log('  node cli.js files restaurant-001');
  log('  node cli.js download restaurant-001 data.bin');
  log('  node cli.js download restaurant-001 sales-2024.csv');
  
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
    case 'clients':
      await listClients();
      break;

    case 'files':
      const clientIdForFiles = args[1];
      if (!clientIdForFiles) {
        log('Error: Client ID is required', 'red');
        log('Usage: node cli.js files <client-id>', 'yellow');
        process.exit(1);
      }
      await listFiles(clientIdForFiles);
      break;

    case 'download':
      const clientId = args[1];
      const filename = args[2];
      if (!clientId) {
        log('Error: Client ID is required', 'red');
        log('Usage: node cli.js download <client-id> <filename>', 'yellow');
        process.exit(1);
      }
      await downloadFile(clientId, filename);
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
