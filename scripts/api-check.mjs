import { generatedPaths, runTypeSpec, snapshotGenerated } from './api-generation.mjs';

const before = snapshotGenerated();
runTypeSpec();
const after = snapshotGenerated();
const files = [...new Set([...before.keys(), ...after.keys()])].sort();
const problems = [];

for (const file of files) {
  const previous = before.get(file);
  const current = after.get(file);

  if (!previous) {
    problems.push(`new generated file is not committed: ${file}`);
  } else if (!current) {
    problems.push(`generated file was not produced: ${file}`);
  } else if (!previous.equals(current)) {
    problems.push(`generated file is out of date: ${file}`);
  }
}

if (problems.length > 0) {
  console.error('Generated API artifacts are out of date. Run `npm run api:generate` and commit the result.');
  for (const problem of problems) {
    console.error(`- ${problem}`);
  }
  process.exit(1);
}

console.log(`Generated API artifacts are up to date (${generatedPaths.join(', ')})`);
