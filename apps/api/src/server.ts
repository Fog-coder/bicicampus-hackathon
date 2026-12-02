import { createApp } from './app.js';
import { openDb } from './db.js';

createApp(openDb()).listen(3001, () => console.log('API en http://localhost:3001'));
