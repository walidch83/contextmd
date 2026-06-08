import { existsSync } from 'fs'
import { join } from 'path'
import type { GitInfo } from '../types.js'

// Lazy import to avoid error if simple-git is not yet installed during dev
async function getGit(cwd: string) {
  const { simpleGit } = await import('simple-git')
  return simpleGit(cwd)
}

export async function scanGit(cwd: string): Promise<GitInfo> {
  const hasHusky = existsSync(join(cwd, '.husky'))

  if (!existsSync(join(cwd, '.git'))) {
    return { recentExamples: [], hasHusky }
  }

  try {
    const git = await getGit(cwd)

    // Get recent commits
    const log = await git.log({ maxCount: 25, '--no-merges': null })
    const messages = log.all.map(c => c.message.trim()).filter(Boolean)

    // Detect commit format from recent messages
    const commitFormat = detectCommitFormat(messages)

    // Get default branch
    let defaultBranch: string | undefined
    try {
      const branches = await git.branch(['-r'])
      if (branches.all.includes('origin/main')) defaultBranch = 'main'
      else if (branches.all.includes('origin/master')) defaultBranch = 'master'
    } catch {
      // non-fatal
    }

    // Pick 2-3 representative examples (different types if conventional)
    const recentExamples = pickExamples(messages, commitFormat)

    return { commitFormat, recentExamples, defaultBranch, hasHusky }
  } catch {
    return { recentExamples: [], hasHusky }
  }
}

function detectCommitFormat(messages: string[]): string | undefined {
  if (messages.length === 0) return undefined

  // Conventional commits: type(scope): description  or  type: description
  const conventionalRe = /^(feat|fix|chore|docs|style|refactor|perf|test|build|ci|revert)(\(.+\))?: .+/
  const conventionalCount = messages.filter(m => conventionalRe.test(m)).length

  // Gitmoji: starts with emoji
  const gitmoji = /^[\u{1F300}-\u{1FAFF}]/u
  const gitmojiCount = messages.filter(m => gitmoji.test(m)).length

  const threshold = Math.max(3, messages.length * 0.6)

  if (conventionalCount >= threshold) return 'type(scope): description  — conventional commits'
  if (gitmojiCount >= threshold) return ':emoji: description  — gitmoji'
  return undefined
}

function pickExamples(messages: string[], format: string | undefined): string[] {
  if (messages.length === 0) return []

  if (format?.includes('conventional')) {
    // Try to pick one of each common type
    const types = ['feat', 'fix', 'chore', 'refactor', 'docs']
    const picked: string[] = []
    for (const type of types) {
      const match = messages.find(m => m.startsWith(type))
      if (match && picked.length < 3) picked.push(match)
    }
    if (picked.length > 0) return picked
  }

  // Fallback: first 3 unique messages
  return messages.slice(0, 3)
}
