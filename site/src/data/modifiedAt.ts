import { execFileSync } from 'node:child_process';
import type { CollectionEntry } from 'astro:content';

const commits = new Map<string, number>();

// A checkout's file timestamps reflect deployment time, not the last edit.
export function modifiedAt(note: CollectionEntry<'notes'>): Date {
  const { publishedAt, updatedAt } = note.data;
  const declared = Math.max(+publishedAt, +(updatedAt ?? publishedAt));
  const path = note.filePath?.replaceAll('\\', '/').split('src/content/notes/').at(1);
  if (!path) return new Date(declared);

  if (!commits.has(path)) {
    let timestamp = 0;
    try {
      const seconds = execFileSync('git', [
        'log', '-1', '--format=%ct', '--', ':(top,literal)site/src/content/notes/' + path
      ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      timestamp = Number(seconds.trim()) * 1000;
    } catch {
      // Source archives without Git history use the dates in frontmatter.
    }
    commits.set(path, timestamp);
  }
  return new Date(Math.max(declared, commits.get(path) ?? 0));
}
