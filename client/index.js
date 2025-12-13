// Load environment variables
try {
  require('dotenv').config();
} catch (error) {
  console.log('dotenv not found, using environment variables only');
}

const WebSocket = require('ws');
const fs = require('fs/promises');
const { createReadStream } = require('fs');
const path = require('path');

// Configuration from environment variables
const SERVER_URL = process.env.SERVER_URL || 'ws://localhost:3000/ws';
const CLIENT_ID = process.env.CLIENT_ID || `client_${Math.random().toString(36).substr(2, 9)}`;
const FILE_DIR = process.env.FILE_DIR || __dirname;
const FILE_PATH = process.env.FILE_PATH || path.join(__dirname, 'data.bin');
const CHUNK_SIZE = parseInt(process.env.CHUNK_SIZE || '1048576'); // Default 1MB
const MAX_RECONNECT_ATTEMPTS = parseInt(process.env.MAX_RECONNECT_ATTEMPTS || '10');
const RECONNECT_BASE_DELAY = parseInt(process.env.RECONNECT_BASE_DELAY || '1000');
const AUTO_CREATE_FILE = process.env.AUTO_CREATE_FILE === 'true';
const AUTO_CREATE_FILE_SIZE = parseInt(process.env.AUTO_CREATE_FILE_SIZE || '104857600'); // Default 100MB

let ws = null;
let reconnectAttempts = 0;

// Connect to server
function connect() {
  console.log(`Connecting to server: ${SERVER_URL}`);
  console.log(`Client ID: ${CLIENT_ID}`);

  ws = new WebSocket(SERVER_URL);

  ws.on('open', () => {
    console.log('Connected to server');
    reconnectAttempts = 0;

    // Register client
    ws.send(JSON.stringify({
      type: 'register',
      clientId: CLIENT_ID,
      timestamp: new Date().toISOString()
    }));
  });

  ws.on('message', async (message) => {
    try {
      const data = JSON.parse(message.toString());

      // Handle registration confirmation
      if (data.type === 'registered') {
        console.log(`Successfully registered with server`);
      }

      // Handle file request
      if (data.type === 'file_request') {
        console.log(`File request received: ${data.requestId}`);
        const filename = data.filename || path.basename(FILE_PATH);
        await handleFileRequest(data.requestId, filename);
      }

      // Handle file list request
      if (data.type === 'file_list_request') {
        console.log(`File list request received: ${data.requestId}`);
        await handleFileListRequest(data.requestId);
      }

    } catch (error) {
      console.error('Error processing message:', error);
    }
  });

  ws.on('close', () => {
    console.log('Disconnected from server');
    attemptReconnect();
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error.message);
  });
}

// Handle file list request from server
async function handleFileListRequest(requestId) {
  try {
    const directory = FILE_DIR;
    const files = await fs.readdir(directory);
    
    // Get file stats for each file
    const fileList = await Promise.all(
      files.map(async (filename) => {
        try {
          const filePath = path.join(directory, filename);
          const stats = await fs.stat(filePath);
          
          // Only include regular files
          if (stats.isFile()) {
            return {
              name: filename,
              size: stats.size,
              modified: stats.mtime,
              path: filePath
            };
          }
          return null;
        } catch (error) {
          return null;
        }
      })
    );

    // Filter out null values and sort by name
    const validFiles = fileList.filter(f => f !== null).sort((a, b) => a.name.localeCompare(b.name));

    console.log(`Sending file list: ${validFiles.length} files found`);

    // Send file list to server
    ws.send(JSON.stringify({
      type: 'file_list',
      requestId: requestId,
      files: validFiles
    }));

  } catch (error) {
    console.error('Error handling file list request:', error);
    
    // Send error to server
    ws.send(JSON.stringify({
      type: 'error',
      requestId: requestId,
      message: error.message
    }));
  }
}

// Handle file request from server
async function handleFileRequest(requestId, filename) {
  try {
    // Construct file path
    const filePath = path.join(FILE_DIR, filename);
    
    // Check if file exists
    const stats = await fs.stat(filePath);
    const fileSize = stats.size;
    const totalChunks = Math.ceil(fileSize / CHUNK_SIZE);

    console.log(`Preparing to send file: ${filename}`);
    console.log(`File size: ${(fileSize / 1024 / 1024).toFixed(2)} MB`);
    console.log(`Total chunks: ${totalChunks}`);
    console.log(`Chunk size: ${(CHUNK_SIZE / 1024).toFixed(0)} KB`);

    // Send file metadata
    ws.send(JSON.stringify({
      type: 'file_metadata',
      requestId: requestId,
      filename: filename,
      size: fileSize,
      chunks: totalChunks
    }));

    // Send file in chunks
    await sendFileInChunks(requestId, filePath, fileSize, totalChunks);

    // Send completion message
    ws.send(JSON.stringify({
      type: 'file_complete',
      requestId: requestId
    }));

    console.log('File transfer complete');

  } catch (error) {
    console.error('Error handling file request:', error);
    
    // Send error to server
    ws.send(JSON.stringify({
      type: 'error',
      requestId: requestId,
      message: error.message
    }));
  }
}

// Send file in chunks
function sendFileInChunks(requestId, filePath, fileSize, totalChunks) {
  return new Promise((resolve, reject) => {
    const stream = createReadStream(filePath, { highWaterMark: CHUNK_SIZE });
    let chunkIndex = 0;
    let sentBytes = 0;

    stream.on('data', (chunk) => {
      // Convert chunk to base64
      const base64Data = chunk.toString('base64');

      // Send chunk
      ws.send(JSON.stringify({
        type: 'file_chunk',
        requestId: requestId,
        chunkIndex: chunkIndex,
        data: base64Data
      }));

      chunkIndex++;
      sentBytes += chunk.length;

      const progress = ((sentBytes / fileSize) * 100).toFixed(1);
      process.stdout.write(`\rSending: ${progress}% (${chunkIndex}/${totalChunks} chunks)`);
    });

    stream.on('end', () => {
      console.log('\nAll chunks sent');
      resolve();
    });

    stream.on('error', (error) => {
      console.error('\nError reading file:', error);
      reject(error);
    });
  });
}

// Attempt to reconnect with exponential backoff
function attemptReconnect() {
  if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
    console.error('Max reconnection attempts reached. Exiting...');
    process.exit(1);
  }

  reconnectAttempts++;
  const delay = Math.min(RECONNECT_BASE_DELAY * Math.pow(2, reconnectAttempts), 30000);
  
  console.log(`Reconnecting in ${delay / 1000} seconds... (Attempt ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`);
  
  setTimeout(() => {
    connect();
  }, delay);
}

// Create sample data file if it doesn't exist
async function ensureDataFile() {
  try {
    await fs.access(FILE_PATH);
    console.log(`Using existing file: ${FILE_PATH}`);
  } catch {
    if (!AUTO_CREATE_FILE) {
      console.error(`File not found: ${FILE_PATH}`);
      console.error(`Set AUTO_CREATE_FILE=true in .env to create it automatically`);
      process.exit(1);
    }

    console.log(`Creating sample data file: ${FILE_PATH}`);
    console.log(`File size: ${(AUTO_CREATE_FILE_SIZE / 1024 / 1024).toFixed(2)} MB`);
    
    const chunkSize = 1024 * 1024; // 1MB
    const chunks = Math.ceil(AUTO_CREATE_FILE_SIZE / chunkSize);
    
    const writeStream = require('fs').createWriteStream(FILE_PATH);
    
    for (let i = 0; i < chunks; i++) {
      const size = Math.min(chunkSize, AUTO_CREATE_FILE_SIZE - (i * chunkSize));
      const buffer = Buffer.alloc(size);
      // Fill with some pattern (not truly random for performance)
      for (let j = 0; j < size; j++) {
        buffer[j] = (i + j) % 256;
      }
      writeStream.write(buffer);
      process.stdout.write(`\rCreating file: ${((i + 1) / chunks * 100).toFixed(1)}%`);
    }
    
    writeStream.end();
    console.log('\nSample file created');
    
    await new Promise(resolve => writeStream.on('finish', resolve));
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down gracefully...');
  if (ws) {
    ws.close();
  }
  process.exit(0);
});

// Start client
async function init() {
  console.log('Starting client...');
  console.log(`Client ID: ${CLIENT_ID}`);
  console.log(`File directory: ${FILE_DIR}`);
  console.log(`Server URL: ${SERVER_URL}`);
  
  // Ensure file directory exists
  try {
    await fs.mkdir(FILE_DIR, { recursive: true });
    console.log(`File directory ready: ${FILE_DIR}`);
  } catch (error) {
    console.error(`Failed to create directory ${FILE_DIR}:`, error.message);
    process.exit(1);
  }
  
  await ensureDataFile();
  connect();
}

init().catch(error => {
  console.error('Failed to start client:', error);
  process.exit(1);
});