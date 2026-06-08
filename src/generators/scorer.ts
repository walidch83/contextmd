import { readFileSync, existsSync } from 'fs'
import { join } from 'path'
import type { ScoreResult, ScoreCheck } from '../types.js'

// The 5 commit-readiness tests from the research (GitHub Blog + community consensus):
//
// 1. Every command in the Commands section can be copy-pasted and run immediately
// 2. The architecture map matches the actual directory structure
// 3. Conventions section contains at least one fact not in README / obvious from stack
// 4. "Do NOT" section contains at least one explicit rejection of a plausible alternative
// 5. The whole file is under 200 lines

export function scoreClaudeFile(cwd: string): ScoreResult {
  const filePath = join(cwd, 'CLAUDE.md')

  if (!existsSync(filePath)) {
    return {
      total: 0,
      checks: [
        {
          name: 'File exists',
          passed: false,
          score: 0,
          feedback: 'No CLAUDE.md found. Run `npx contextmd` to generate one.',
        },
      ],
    }
  }

  const content = readFileSync(filePath, 'utf-8')
  const lines = content.split('\n')

  const checks: ScoreCheck[] = [
    checkCommands(content),
    checkArchitecture(content, cwd),
    checkConventions(content),
    checkDoNot(content),
    checkLength(lines),
  ]

  const total = Math.round(checks.reduce((sum, c) => sum + c.score, 0))

  return { total, checks }
}

// ─── Individual checks ────────────────────────────────────────────────────────

function checkCommands(content: string): ScoreCheck {
  const hasCommandsSection = /^## Commands/m.test(content)
  const commandMatches = content.match(/`([^`]+)`/g) ?? []
  const hasExecutableCommands = commandMatches.some(cmd => {
    const inner = cmd.replace(/`/g, '')
    return /^(npm|pnpm|yarn|bun|node|npx|vitest|jest|tsc|next|vite|deno)/.test(inner)
  })

  const passed = hasCommandsSection && hasExecutableCommands
  return {
    name: 'Commands are executable',
    passed,
    score: passed ? 20 : hasCommandsSection ? 10 : 0,
    feedback: passed
      ? 'Commands section has executable commands.'
      : !hasCommandsSection
      ? 'Missing ## Commands section. Add dev, build, test commands.'
      : 'Commands section found but commands are not in backtick format.',
  }
}

function checkArchitecture(content: string, cwd: string): ScoreCheck {
  const hasArchSection = /^## Architecture/m.test(content)
  if (!hasArchSection) {
    return {
      name: 'Architecture map',
      passed: false,
      score: 0,
      feedback: 'Missing ## Architecture section with directory map.',
    }
  }

  const archSection = content.split(/^## /m).find(s => s.startsWith('Architecture'))
  const mentionedDirs = (archSection?.match(/`([^`/]+\/[^`]*)`/g) ?? [])
    .map(m => m.replace(/`/g, '').replace(/\/$/, ''))

  const existCount = mentionedDirs.filter(d => {
    try { return existsSync(join(cwd, d)) } catch { return false }
  }).length

  const accuracy = mentionedDirs.length > 0 ? existCount / mentionedDirs.length : 1
  const passed = accuracy >= 0.8 || mentionedDirs.length === 0

  return {
    name: 'Architecture matches actual structure',
    passed,
    score: passed ? 20 : 10,
    feedback: passed
      ? 'Architecture section looks accurate.'
      : `${mentionedDirs.length - existCount} directories in Architecture section don't exist. Run \`contextmd sync\` to update.`,
  }
}

function checkConventions(content: string): ScoreCheck {
  const hasSection = /^## Conventions/m.test(content)
  if (!hasSection) {
    return {
      name: 'Conventions encode team decisions',
      passed: false,
      score: 0,
      feedback: 'Missing ## Conventions section. Add at least one non-obvious team decision.',
    }
  }

  const section = content.split(/^## /m).find(s => s.startsWith('Conventions'))
  const bulletCount = (section?.match(/^- /gm) ?? []).length
  const passed = bulletCount >= 1

  return {
    name: 'Conventions encode team decisions',
    passed,
    score: passed ? 20 : 10,
    feedback: passed
      ? `${bulletCount} convention${bulletCount === 1 ? '' : 's'} documented.`
      : 'Conventions section is empty. Add at least one non-obvious team decision.',
  }
}

function checkDoNot(content: string): ScoreCheck {
  const hasSection = /^## Do NOT/m.test(content)
  if (!hasSection) {
    return {
      name: 'Do NOT prevents architectural drift',
      passed: false,
      score: 0,
      feedback: 'Missing ## Do NOT section. Add 2-3 explicit rejections of plausible alternatives.',
    }
  }

  const section = content.split(/^## /m).find(s => s.startsWith('Do NOT'))
  const bulletCount = (section?.match(/^- /gm) ?? []).length
  const passed = bulletCount >= 1

  return {
    name: 'Do NOT prevents architectural drift',
    passed,
    score: passed ? 20 : 10,
    feedback: passed
      ? `${bulletCount} explicit rejection${bulletCount === 1 ? '' : 's'} documented.`
      : 'Do NOT section is empty. Add explicit rejections of alternatives the team has decided against.',
  }
}

function checkLength(lines: string[]): ScoreCheck {
  const count = lines.length
  const passed = count <= 200
  let score: number
  if (count <= 150) score = 20
  else if (count <= 200) score = 15
  else if (count <= 300) score = 10
  else score = 0

  return {
    name: 'File under 200 lines',
    passed,
    score,
    feedback: passed
      ? `${count} lines — within the 200-line limit.`
      : `${count} lines — exceeds 200-line limit. Claude may treat it as low-signal. Trim or move detail to agent_docs/.`,
  }
}
