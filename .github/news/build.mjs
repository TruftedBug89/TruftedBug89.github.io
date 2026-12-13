import { writeFile } from 'node:fs/promises';
import { collect } from './reposts.mjs';

const { X_BEARER_TOKEN, X_USER_ID } = process.env;

async function read(path, query) {
  const url = new URL(path, 'https://api.x.com/2/');
  url.search = new URLSearchParams(query);
  const response = await fetch(url, {
    headers: { Authorization: 'Bearer ' + X_BEARER_TOKEN },
    redirect: 'error',
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw Error('Upstream error');
  return response.json();
}

if (X_BEARER_TOKEN && X_USER_ID) {
  try {
    const stories = await collect(read, X_USER_ID);
    await writeFile('news.json', JSON.stringify({ stories }));
  } catch {
    // Upstream errors can include the private request URL. Never print them.
    console.error('News refresh failed. Check X API access and Actions configuration.');
    process.exitCode = 1;
  }
} else if (X_BEARER_TOKEN || X_USER_ID) {
  console.error('News configuration is incomplete.');
  process.exitCode = 1;
}
