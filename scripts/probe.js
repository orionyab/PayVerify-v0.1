import { mkdir, writeFile } from 'node:fs/promises';
import { probe } from '../server/probe.js';
const url = process.argv[2];
if (!url) { console.log('Usage: npm run probe -- "<receipt link>"'); process.exit(1); }
try {
  const { body, ...info } = await probe(url);
  await mkdir('samples', { recursive: true });
  const file = `samples/${Date.now()}.bin`;
  await writeFile(file, body);
  console.log({ ...info, bytes: body.length, saved: file });
} catch (e) { console.log('Failed:', e.cause?.code || e.message); }
