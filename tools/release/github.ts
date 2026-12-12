import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { validateMetadata } from './contracts.ts';

function gh(...args: string[]) {
  const result = spawnSync('gh', args, { encoding: 'utf8' });
  const command = args.slice(0, 2).join(' ');
  if (result.error && 'code' in result.error && result.error.code === 'ENOENT')
    throw new Error('Install the GitHub CLI (gh).');
  if (result.error || result.signal || result.status !== 0) {
    const reason = result.signal ?? (result.error ? 'process error' : `exit ${result.status}`);
    throw new Error(`gh ${command} failed (${reason}). Check release state before retrying.`);
  }
  return result.stdout;
}

function releaseExists(tag: string) {
  // A failed "gh release view" cannot distinguish absence from a lookup failure.
  const output = gh(
    'api',
    'graphql',
    '-F',
    'owner={owner}',
    '-F',
    'name={repo}',
    '-f',
    `tag=${tag}`,
    '-f',
    'query=query($owner:String!, $name:String!, $tag:String!) { repository(owner:$owner, name:$name) { release(tagName:$tag) { tagName } } }',
  );
  try {
    const response: {
      errors?: unknown;
      data?: { repository?: { release?: { tagName?: unknown } | null } };
    } = JSON.parse(output);
    const release = response.data?.repository?.release;
    if (!('errors' in response) && (release === null || release?.tagName === tag)) {
      return release !== null;
    }
  } catch {
    // Never echo the GitHub response or a parser error containing its contents.
  }
  throw new Error('Invalid GitHub release lookup response.');
}

async function main() {
  const directory = process.argv[2];
  assert.ok(process.argv.length === 3 && directory, 'Provide the validated release directory.');
  const tag = process.env.RELEASE_TAG;
  assert.ok(tag && process.env.GITHUB_REF === `refs/tags/${tag}`, 'Expected the release tag ref.');
  assert.ok(process.env.GH_TOKEN, 'Set GH_TOKEN for the release step.');
  const pkg: unknown = JSON.parse(
    await readFile(new URL('../../package.json', import.meta.url), 'utf8'),
  );
  validateMetadata(pkg, { tag });

  // publish.ts has verified this exact archive, checksum and notes against the tagged commit.
  const output = resolve(directory);
  const assets = [join(output, `tkstang-exhibit-${pkg.version}.tgz`), join(output, 'SHA256SUMS')];
  const notes = ['--notes-file', join(output, 'release-notes.md')];
  if (releaseExists(tag)) {
    gh('release', 'edit', tag, ...notes);
    gh('release', 'upload', tag, ...assets, '--clobber');
  } else {
    gh('release', 'create', tag, ...assets, '--verify-tag', '--title', `Release ${tag}`, ...notes);
  }
  process.stdout.write(`GitHub Release ${tag} and assets are up to date.\n`);
}

await main();
