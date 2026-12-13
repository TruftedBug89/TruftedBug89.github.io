import { writeFile } from 'node:fs/promises';
import { collect } from './reposts.mjs';

const { TWEXAPI_KEY, X_SCREEN_NAME } = process.env;

async function read(query) {
  const response = await fetch('https://api.twexapi.io/twitter/advanced_search/page', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + TWEXAPI_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(query),
    redirect: 'error',
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw Error('Upstream error');
  return response.json();
}

if (TWEXAPI_KEY && X_SCREEN_NAME) {
  try {
    const stories = await collect(read, X_SCREEN_NAME);
    await writeFile('news.json', JSON.stringify({ stories }));
  } catch {
    // Upstream errors can include the private search query. Never print them.
    console.error('News refresh failed. Check TwexAPI access and Actions configuration.');
    process.exitCode = 1;
  }
} else if (TWEXAPI_KEY || X_SCREEN_NAME) {
  console.error('News configuration is incomplete.');
  process.exitCode = 1;
}
