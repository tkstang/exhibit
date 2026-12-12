import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import pkg from '../../package.json' with { type: 'json' };

const tag = `v${pkg.version}`;
const absent = JSON.stringify({ data: { repository: { release: null } } });
const existing = JSON.stringify({ data: { repository: { release: { tagName: tag } } } });

async function run(t: TestContext, response: string, fail = '', ref = `refs/tags/${tag}`) {
  const root = await mkdtemp(join(tmpdir(), 'exhibit github-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const log = join(root, 'calls');
  await writeFile(log, '');
  await writeFile(
    join(root, 'gh'),
    `#!${process.execPath}
const args = process.argv.slice(2);
require('node:fs').appendFileSync(process.env.LOG, JSON.stringify(args) + '\\n');
if (args[0] === 'api') process.stdout.write(process.env.RESPONSE);
if (args[1] === process.env.FAIL) {
  process.stderr.write(process.env.GH_TOKEN);
  process.exitCode = 1;
}
`,
    { mode: 0o700 },
  );

  // PATH contains only the fake. No real gh, credentials or user config can be used.
  const result = spawnSync(process.execPath, ['tools/release/github.ts', root], {
    encoding: 'utf8',
    env: {
      PATH: root,
      GH_TOKEN: 'fake-token',
      RELEASE_TAG: tag,
      GITHUB_REF: ref,
      LOG: log,
      RESPONSE: response,
      FAIL: fail,
    },
  });
  assert.ifError(result.error);
  assert.doesNotMatch(result.stdout + result.stderr, /fake-token/);
  const calls: string[][] = (await readFile(log, 'utf8'))
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  assert.doesNotMatch(JSON.stringify(calls), /fake-token/);
  return { ...result, calls, root };
}

test('a missing release creates only against the verified tag with notes and both assets', async (t) => {
  const { status, stderr, calls, root } = await run(t, absent);
  assert.equal(status, 0, stderr);
  assert.deepEqual(calls[0]?.slice(0, 8), [
    'api',
    'graphql',
    '-F',
    'owner={owner}',
    '-F',
    'name={repo}',
    '-f',
    `tag=${tag}`,
  ]);
  assert.deepEqual(calls.slice(1), [
    [
      'release',
      'create',
      tag,
      join(root, `tkstang-exhibit-${pkg.version}.tgz`),
      join(root, 'SHA256SUMS'),
      '--verify-tag',
      '--title',
      `Release ${tag}`,
      '--notes-file',
      join(root, 'release-notes.md'),
    ],
  ]);
});

test('recovery edits the notes before replacing the archive and checksum', async (t) => {
  const { status, stderr, calls, root } = await run(t, existing);
  assert.equal(status, 0, stderr);
  assert.deepEqual(calls.slice(1), [
    ['release', 'edit', tag, '--notes-file', join(root, 'release-notes.md')],
    [
      'release',
      'upload',
      tag,
      join(root, `tkstang-exhibit-${pkg.version}.tgz`),
      join(root, 'SHA256SUMS'),
      '--clobber',
    ],
  ]);
});

test('failed, incomplete or inconsistent lookups never authorize writes', async (t) => {
  for (const [response, fail] of [
    [absent, 'graphql'],
    ['malformed fake-token'],
    ['{"data":{"repository":null}}'],
    ['{"data":{"repository":{"release":null}},"errors":[{}]}'],
    ['{"data":{"repository":{"release":{"tagName":"other"}}}}'],
  ] as const) {
    const { status, calls, stderr } = await run(t, response, fail);
    assert.equal(status, 1);
    assert.match(stderr, /gh api graphql failed|Invalid GitHub release lookup/);
    assert.deepEqual(
      calls.map((args) => args[0]),
      ['api'],
    );
  }
});

test('failed edits stop before upload and failed uploads and creates fail the step', async (t) => {
  for (const command of ['edit', 'upload', 'create']) {
    const { status, calls, stderr } = await run(
      t,
      command === 'create' ? absent : existing,
      command,
    );
    assert.equal(status, 1);
    assert.ok(stderr.includes(`gh release ${command} failed (exit 1)`));
    assert.equal(calls.at(-1)?.[1], command);
  }
});

test('a branch ref cannot reach gh even when the tag argument is valid', async (t) => {
  const { status, calls, stderr } = await run(t, absent, '', 'refs/heads/main');
  assert.equal(status, 1);
  assert.match(stderr, /release tag ref/);
  assert.deepEqual(calls, []);
});
