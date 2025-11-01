const WebSocket = require('ws');
const logger = require('../utils/logger');
const { setGauge } = require('../utils/metrics');

class WebSocketServer {
  constructor(server, matchingEngine) {
    this.wss = new WebSocket.Server({ server, path: '/stream' });
    this.matchingEngine = matchingEngine;
    this.clients = new Set();
    this.setupEventHandlers();
    this.setupMatchingEngineListeners();
  }

  setupEventHandlers() {
    this.wss.on('connection', (ws, req) => {
      logger.info('New WebSocket connection', {
        ip: req.socket.remoteAddress,
      });

      this.clients.add(ws);
      setGauge('active_websocket_connections', this.clients.size);

      // Send welcome message
      ws.send(
        JSON.stringify({
          type: 'connected',
          message: 'Connected to trading engine stream',
          timestamp: new Date().toISOString(),
        })
      );

      ws.on('message', (message) => {
        try {
          const data = JSON.parse(message);
          this.handleClientMessage(ws, data);
        } catch (error) {
          logger.error('Invalid WebSocket message', { error: error.message });
          ws.send(
            JSON.stringify({
              type: 'error',
              message: 'Invalid message format',
            })
          );
        }
      });

      ws.on('close', () => {
        this.clients.delete(ws);
        setGauge('active_websocket_connections', this.clients.size);
        logger.info('WebSocket connection closed', {
          activeConnections: this.clients.size,
        });
      });

      ws.on('error', (error) => {
        logger.error('WebSocket error', { error: error.message });
      });
    });
  }

  setupMatchingEngineListeners() {
    // Broadcast trades
    this.matchingEngine.on('trade', (trade) => {
      this.broadcast({
        type: 'trade',
        data: trade,
        timestamp: new Date().toISOString(),
      });
    });

    // Broadcast orderbook updates
    this.matchingEngine.on('orderbookUpdate', (update) => {
      this.broadcast({
        type: 'orderbook_delta',
        data: update,
        timestamp: new Date().toISOString(),
      });
    });

    // Broadcast order updates
    this.matchingEngine.on('orderUpdate', (update) => {
      this.broadcast({
        type: 'order_update',
        data: update,
        timestamp: new Date().toISOString(),
      });
    });
  }

  handleClientMessage(ws, message) {
    const { type, data } = message;

    switch (type) {
      case 'subscribe':
        // Client subscribes to specific channels
        logger.info('Client subscribed', { channels: data.channels });
        ws.send(
          JSON.stringify({
            type: 'subscribed',
            channels: data.channels,
          })
        );
        break;

      case 'ping':
        ws.send(JSON.stringify({ type: 'pong' }));
        break;

      default:
        ws.send(
          JSON.stringify({
            type: 'error',
            message: 'Unknown message type',
          })
        );
    }
  }

  broadcast(message) {
    const payload = JSON.stringify(message);
    let sentCount = 0;

    this.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(payload);
          sentCount++;
        } catch (error) {
          logger.error('Error broadcasting to client', { error: error.message });
        }
      }
    });

    logger.debug('Broadcasted message', {
      type: message.type,
      clients: sentCount,
    });
  }

  close() {
    this.wss.close();
    logger.info('WebSocket server closed');
  }
}

module.exports = WebSocketServer;
