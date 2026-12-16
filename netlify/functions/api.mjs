import serverless from 'serverless-http';
import { app, initializeDatabase } from '../../backend/server.js';

const expressHandler = serverless(app);

export const handler = async (event, context) => {
  // Health checks must remain available even when the database is unavailable.
  // Netlify may pass either the rewritten /api/health path or the direct
  // /.netlify/functions/api/health path to this function.
  const requestPath = String(event.path || new URL(event.rawUrl || 'https://localhost/').pathname);
  if (event.httpMethod === 'GET' && /(?:^|\/)health\/?$/.test(requestPath)) {
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      body: JSON.stringify({ status: 'ok', service: 'freedom-groups-transport-api' })
    };
  }

  try {
    await initializeDatabase();
    return await expressHandler(event, context);
  } catch (error) {
    console.error('API initialization/request failed:', error?.message || 'Unknown error');
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'The booking service is temporarily unavailable. Please try again.' })
    };
  }
};
