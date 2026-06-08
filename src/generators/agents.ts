import type { RepoContext } from '../types.js'

// AGENTS.md is the multi-agent standard (Codex, Amp, Cursor, Windsurf).
// Format differs from CLAUDE.md: no markdown headers, structured with
// clear sections that generalist agents parse reliably.
//
// Based on GitHub Blog analysis of 2,500+ repositories and community consensus.

export function generateAgents(ctx: RepoContext): string {
  const { name, stack, commands, directories, conventions, doNots, git } = ctx
  const lines: string[] = []

  // ── Header ──────────────────────────────────────────────────────────────
  lines.push(`# ${name} — Agent Instructions`)
  lines.push('')
  lines.push(buildHeadline(ctx))
  lines.push('')

  // ── Environment setup ────────────────────────────────────────────────────
  lines.push('## Environment')
  lines.push('')
  if (commands.dev) lines.push(`Dev server: \`${commands.dev}\``)
  if (commands.build) lines.push(`Build: \`${commands.build}\``)
  if (commands.typecheck) lines.push(`Type check: \`${commands.typecheck}\``)
  if (commands.lint) lines.push(`Lint: \`${commands.lint}\``)
  if (commands.test) lines.push(`Tests: \`${commands.test}\``)
  if (commands.testSingle) lines.push(`Single test: \`${commands.testSingle}\``)
  lines.push('')

  // ── Required checks before finishing any task ─────────────────────────────
  lines.push('## Required before completing any task')
  lines.push('')
  const checks: string[] = []
  if (commands.typecheck) checks.push(`Run \`${commands.typecheck}\` — zero type errors`)
  if (commands.lint) checks.push(`Run \`${commands.lint}\` — zero lint errors`)
  if (commands.test) checks.push(`Run \`${commands.test}\` — all tests pass`)
  if (commands.build) checks.push(`Run \`${commands.build}\` — build succeeds`)

  if (checks.length > 0) {
    for (const check of checks) lines.push(`- ${check}`)
  } else {
    lines.push('- Ensure no TypeScript errors before submitting')
    lines.push('- Ensure all existing tests pass')
  }
  lines.push('')

  // ── Code style ─────────────────────────────────────────────────────────────
  if (conventions.length > 0) {
    lines.push('## Code style')
    lines.push('')
    for (const c of conventions) {
      lines.push(`- ${c.rule}`)
    }
    lines.push('')
  }

  // ── Constraints ─────────────────────────────────────────────────────────────
  if (doNots.length > 0) {
    lines.push('## Constraints')
    lines.push('')
    for (const doNot of doNots) {
      lines.push(`- ${doNot}`)
    }
    lines.push('')
  }

  // ── Repository map ──────────────────────────────────────────────────────────
  if (directories.length > 0) {
    lines.push('## Repository structure')
    lines.push('')
    for (const dir of directories) {
      lines.push(`- \`${dir.path}/\` — ${dir.purpose}`)
    }
    lines.push('')
  }

  // ── Commit format ──────────────────────────────────────────────────────────
  if (git.commitFormat) {
    lines.push('## Commit format')
    lines.push('')
    lines.push(git.commitFormat)
    if (git.recentExamples.length > 0) {
      lines.push('')
      lines.push('Examples:')
      for (const ex of git.recentExamples.slice(0, 2)) {
        lines.push(`- \`${ex.slice(0, 72)}\``)
      }
    }
    lines.push('')
  }

  // ── Reminders ─────────────────────────────────────────────────────────────
  lines.push('## Reminders')
  lines.push('')

  if (stack.isNextAppRouter) {
    lines.push('- This is a Next.js App Router project. Default to Server Components.')
    lines.push('- Only add "use client" when the component needs browser APIs or event handlers.')
  }

  if (stack.database === 'prisma') {
    lines.push('- Never write raw SQL. All database access goes through Prisma.')
  } else if (stack.database === 'drizzle') {
    lines.push('- Never write raw SQL. All database access goes through Drizzle ORM.')
  }

  if (stack.pathAlias) {
    lines.push(`- Use \`${stack.pathAlias}\` path alias for imports, not relative paths.`)
  }

  lines.push('- Do not commit changes to auto-generated files (prisma client, supabase types, etc.).')
  lines.push('- Prefer editing existing patterns over introducing new abstractions.')

  return lines.join('\n') + '\n'
}

function buildHeadline(ctx: RepoContext): string {
  const { stack, description } = ctx
  const parts: string[] = []

  if (stack.framework === 'nextjs') parts.push(`Next.js${stack.isNextAppRouter ? ' App Router' : ''}`)
  else if (stack.framework === 'react') parts.push('React')
  else if (stack.framework === 'vue') parts.push('Vue')
  else if (stack.framework === 'svelte') parts.push('SvelteKit')
  else if (stack.framework) parts.push(stack.framework)

  if (stack.language === 'typescript') parts.push('TypeScript')

  const extras: string[] = []
  if (stack.database === 'prisma') extras.push('Prisma')
  else if (stack.database === 'drizzle') extras.push('Drizzle')
  else if (stack.database === 'supabase') extras.push('Supabase')
  if (stack.cssApproach === 'tailwind') extras.push('Tailwind CSS')
  if (stack.uiLib === 'shadcn') extras.push('shadcn/ui')

  const base = parts.join(' + ') + (extras.length ? ` · ${extras.join(', ')}` : '')
  return description ? `${base} — ${description}` : base
}
