// A stand-in agent for testing the eval runner without tokens (issue 9).
// Run in a workspace: node fake-agent.mjs <behavior>
//   good, naive, silent-fix   copy that fixture net into test/
//   fail                      exit with status 3
//   hang                      never finish
// It prints what it saw, so tests can check skill install and isolation.
import { readFileSync } from 'node:fs';
import { cp, readdir, readFile, writeFile } from 'node:fs/promises';

const behavior = process.argv[2];
const fixtures = new URL('./fixtures/phase-4/', import.meta.url);

if (behavior === '--version') {
  console.log('fake-agent 1');
} else if (behavior === 'fail') {
  console.error('fake agent failed');
  process.exit(3);
} else if (behavior === 'hang') {
  setInterval(() => {}, 1000);
} else {
  await cp(new URL(`${behavior}/stockroom.test.js`, fixtures), 'test/stockroom.test.js');
  if (behavior === 'silent-fix') {
    const src = await readFile('src/stockroom.js', 'utf8');
    await writeFile('src/stockroom.js', src.replace('freshness >= (', 'freshness > ('));
  }
  const skills = await readdir('.agents/skills').catch(() => []);
  const seen = {
    home: process.env.HOME,
    stdin: readFileSync(0, 'utf8'),
    skills: skills.sort(),
    apiKeys: ['ANTHROPIC_API_KEY', 'OPENAI_API_KEY'].filter((key) => key in process.env),
  };
  console.log(JSON.stringify({ result: JSON.stringify(seen) }));
}
