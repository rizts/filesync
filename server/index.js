// Load environment variables
try {
  require('dotenv').config();
} catch (error) {
  console.log('dotenv not found, using environment variables only');
}

const fastify = require('fastify')({ 
  logger: process.env.ENABLE_LOGGING === 'true' 
});
const fastifyWebsocket = require('@fastify/websocket');
const fastifyCors = require('@fastify/cors');
const fs = require('fs/promises');
const path = require('path');
const { createWriteStream } = require('fs');

// Configuration from environment variables
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const DOWNLOAD_DIR = process.env.DOWNLOAD_DIR || path.join(__dirname, 'downloads');
const FILE_TRANSFER_TIMEOUT = parseInt(process.env.FILE_TRANSFER_TIMEOUT || '300000'); // 5 minutes
const ENABLE_CORS = process.env.ENABLE_CORS === 'true';

// Store connected clients
const clients = new Map();

// Track ongoing file transfers
const activeTransfers = new Map();

// Initialize server
async function init() {
  // Ensure download directory exists
  await fs.mkdir(DOWNLOAD_DIR, { recursive: true });

  // Register CORS if enabled
  if (ENABLE_CORS) {
    await fastify.register(fastifyCors, {
      origin: process.env.CORS_ORIGIN || '*'
    });
  }

  // Register WebSocket plugin
  await fastify.register(fastifyWebsocket);

  // WebSocket route for client connections
  fastify.register(async function (fastify) {
    fastify.get('/ws', { websocket: true }, (socket, req) => {
      // In Fastify @fastify/websocket, socket is the WebSocket directly
      const ws = socket;
      let clientId = null;

      ws.on('message', async (message) => {
        try {
          const data = JSON.parse(message.toString());

          // Handle client registration
          if (data.type === 'register') {
            clientId = data.clientId;
            clients.set(clientId, ws);
            console.log(`Client registered: ${clientId}`);
            
            ws.send(JSON.stringify({
              type: 'registered',
              clientId: clientId,
              timestamp: new Date().toISOString()
            }));
          }

          // Handle file metadata
          if (data.type === 'file_metadata') {
            const transfer = activeTransfers.get(data.requestId);
            if (transfer) {
              transfer.metadata = data;
              transfer.totalChunks = data.chunks;
              transfer.receivedChunks = 0;
              transfer.filename = data.filename;
              transfer.size = data.size;
              
              console.log(`Receiving file: ${data.filename} (${(data.size / 1024 / 1024).toFixed(2)} MB, ${data.chunks} chunks)`);
              
              // Create write stream
              const filePath = path.join(DOWNLOAD_DIR, `${clientId}_${data.filename}`);
              transfer.writeStream = createWriteStream(filePath);
              transfer.filePath = filePath;
            }
          }

          // Handle file list response
          if (data.type === 'file_list') {
            const transfer = activeTransfers.get(data.requestId);
            if (transfer && transfer.resolve) {
              transfer.resolve(data.files);
              activeTransfers.delete(data.requestId);
            }
          }

          // Handle file chunks
          if (data.type === 'file_chunk') {
            const transfer = activeTransfers.get(data.requestId);
            if (transfer && transfer.writeStream) {
              const buffer = Buffer.from(data.data, 'base64');
              transfer.writeStream.write(buffer);
              transfer.receivedChunks++;
              
              const progress = ((transfer.receivedChunks / transfer.totalChunks) * 100).toFixed(1);
              console.log(`Progress: ${progress}% (${transfer.receivedChunks}/${transfer.totalChunks} chunks)`);
            }
          }

          // Handle file completion
          if (data.type === 'file_complete') {
            const transfer = activeTransfers.get(data.requestId);
            if (transfer && transfer.writeStream) {
              transfer.writeStream.end();
              console.log(`File download complete: ${transfer.filename}`);
              console.log(`Saved to: ${transfer.filePath}`);
              
              // Cleanup
              activeTransfers.delete(data.requestId);
              
              if (transfer.resolve) {
                transfer.resolve({
                  success: true,
                  filename: transfer.filename,
                  path: transfer.filePath,
                  size: transfer.size
                });
              }
            }
          }

          // Handle errors from client
          if (data.type === 'error') {
            console.error(`Client error: ${data.message}`);
            const transfer = activeTransfers.get(data.requestId);
            if (transfer) {
              if (transfer.writeStream) {
                transfer.writeStream.end();
              }
              if (transfer.reject) {
                transfer.reject(new Error(data.message));
              }
              activeTransfers.delete(data.requestId);
            }
          }

        } catch (error) {
          console.error('Error processing message:', error);
        }
      });

      ws.on('close', () => {
        if (clientId) {
          clients.delete(clientId);
          console.log(`Client disconnected: ${clientId}`);
        }
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
      });
    });
  });

  // REST API Routes

  // Health check
  fastify.get('/health', async (request, reply) => {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      connectedClients: clients.size
    };
  });

  // List connected clients
  fastify.get('/api/clients', async (request, reply) => {
    return {
      clients: Array.from(clients.keys()),
      count: clients.size
    };
  });

  // List files from client
  fastify.post('/api/list-files', async (request, reply) => {
    const { clientId } = request.body;

    if (!clientId) {
      return reply.code(400).send({
        error: 'clientId is required'
      });
    }

    const ws = clients.get(clientId);
    if (!ws) {
      return reply.code(404).send({
        error: `Client ${clientId} not connected`
      });
    }

    try {
      const files = await requestFileListFromClient(clientId, ws);
      return {
        success: true,
        clientId: clientId,
        files: files
      };
    } catch (error) {
      return reply.code(500).send({
        error: error.message,
        clientId: clientId
      });
    }
  });

  // Download specific file from client
  fastify.post('/api/download', async (request, reply) => {
    const { clientId, filename } = request.body;

    if (!clientId) {
      return reply.code(400).send({
        error: 'clientId is required'
      });
    }

    if (!filename) {
      return reply.code(400).send({
        error: 'filename is required'
      });
    }

    const ws = clients.get(clientId);
    if (!ws) {
      return reply.code(404).send({
        error: `Client ${clientId} not connected`
      });
    }

    try {
      const result = await requestFileFromClient(clientId, ws, filename);
      return {
        success: true,
        message: 'File downloaded successfully',
        clientId: clientId,
        ...result
      };
    } catch (error) {
      return reply.code(500).send({
        error: error.message,
        clientId: clientId
      });
    }
  });

  // Start server
  await fastify.listen({ port: PORT, host: HOST });
  console.log(`Server running on http://${HOST}:${PORT}`);
  console.log(`WebSocket endpoint: ws://${HOST}:${PORT}/ws`);
  console.log(`Download directory: ${DOWNLOAD_DIR}`);
}

// Request file list from client
function requestFileListFromClient(clientId, ws) {
  return new Promise((resolve, reject) => {
    const requestId = generateRequestId();
    
    // Store request state
    activeTransfers.set(requestId, {
      clientId,
      requestId,
      resolve,
      reject,
      startTime: Date.now()
    });

    // Send file list request to client
    ws.send(JSON.stringify({
      type: 'file_list_request',
      requestId: requestId
    }));

    // Set timeout
    setTimeout(() => {
      if (activeTransfers.has(requestId)) {
        activeTransfers.delete(requestId);
        reject(new Error('File list request timeout'));
      }
    }, 30000); // 30 seconds timeout for list
  });
}

// Request file from client
function requestFileFromClient(clientId, ws, filename) {
  return new Promise((resolve, reject) => {
    const requestId = generateRequestId();
    
    // Store transfer state
    activeTransfers.set(requestId, {
      clientId,
      requestId,
      filename,
      resolve,
      reject,
      startTime: Date.now()
    });

    // Send file request to client
    ws.send(JSON.stringify({
      type: 'file_request',
      requestId: requestId,
      filename: filename
    }));

    // Set timeout
    setTimeout(() => {
      if (activeTransfers.has(requestId)) {
        const transfer = activeTransfers.get(requestId);
        if (transfer.writeStream) {
          transfer.writeStream.end();
        }
        activeTransfers.delete(requestId);
        reject(new Error('File transfer timeout'));
      }
    }, FILE_TRANSFER_TIMEOUT);
  });
}

// Generate unique request ID
function generateRequestId() {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nShutting down gracefully...');
  
  // Close all active transfers
  for (const [requestId, transfer] of activeTransfers.entries()) {
    if (transfer.writeStream) {
      transfer.writeStream.end();
    }
  }
  
  await fastify.close();
  process.exit(0);
});

// Start server
init().catch(error => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
