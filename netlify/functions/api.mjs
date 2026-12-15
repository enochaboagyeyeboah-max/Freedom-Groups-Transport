import serverless from 'serverless-http';
import { app, initializeDatabase } from '../../backend/server.js';

const expressHandler = serverless(app);

export const handler = async (event, context) => {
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
