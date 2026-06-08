import { program } from 'commander'
import { writeFileSync, existsSync, mkdirSync } from 'fs'
import { join, dirname } from 'path'
import { createInterface } from 'readline'
import { scanRepo } from './scanner/index.js'
import { generateClaude } from './generators/claude.js'
import { generateAgents } from './generators/agents.js'
import { generateRulerFiles } from './generators/ruler.js'
import { scoreClaudeFile } from './generators/scorer.js'

const VERSION = '0.1.0'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function write(filePath: string, content: string, overwrite = false) {
  if (!overwrite && existsSync(filePath)) {
    console.log(`  ⚠  ${filePath} already exists — use --force to overwrite`)
    return false
  }
  mkdirSync(dirname(filePath), { recursive: true })
  writeFileSync(filePath, content, 'utf-8')
  return true
}

function lineCount(content: string) {
  return content.split('\n').length
}

async function promptSubscribe() {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  return new Promise<void>(resolve => {
    rl.question(
      '\n📬 Get notified about updates? Enter email (or press Enter to skip): ',
      (email) => {
        rl.close()
        if (email && email.includes('@')) {
          console.log(`  ✓  Noted — ${email} will receive release notes`)
          // TODO Phase 3: POST to Supabase edge function
          // fetch('https://api.contextmd.dev/subscribe', { method: 'POST', body: JSON.stringify({ email }) })
        }
        resolve()
      }
    )
  })
}

// ─── Commands ─────────────────────────────────────────────────────────────────

program
  .name('contextmd')
  .description('Generate and sync CLAUDE.md and AGENTS.md for your repo')
  .version(VERSION)

// ── init (default) ────────────────────────────────────────────────────────────

program
  .command('init', { isDefault: true })
  .description('Generate CLAUDE.md and AGENTS.md in the current directory')
  .option('-f, --force', 'overwrite existing files')
  .option('--ruler', 'also write .ruler/ files for ruler.js fan-out (27+ agent formats)')
  .option('--no-agents', 'skip AGENTS.md generation')
  .option('--no-subscribe', 'skip the email subscribe prompt')
  .action(async (opts) => {
    const cwd = process.cwd()

    let spinner: { stop: () => void } | null = null
    try {
      const { default: ora } = await import('ora')
      spinner = ora('Scanning repository...').start()
    } catch {
      console.log('Scanning repository...')
    }

    let ctx: Awaited<ReturnType<typeof scanRepo>>
    try {
      ctx = await scanRepo(cwd)
      if (spinner) spinner.stop()
    } catch (err: unknown) {
      if (spinner) spinner.stop()
      const msg = err instanceof Error ? err.message : String(err)
      console.error(`\n✗  Scan failed: ${msg}`)
      process.exit(1)
    }

    const { default: chalk } = await import('chalk')

    console.log(`\n${chalk.bold(ctx.name)} — ${ctx.stack.language}${ctx.stack.framework ? ` / ${ctx.stack.framework}` : ''}`)
    console.log()

    // ── CLAUDE.md ──
    const claudeContent = generateClaude(ctx)
    const claudePath = join(cwd, 'CLAUDE.md')
    const claudeWritten = write(claudePath, claudeContent, opts.force)
    if (claudeWritten) {
      console.log(`  ${chalk.green('✓')}  CLAUDE.md  ${chalk.dim(`(${lineCount(claudeContent)} lines)`)}`)
    }

    // ── AGENTS.md ──
    if (opts.agents !== false) {
      const agentsContent = generateAgents(ctx)
      const agentsPath = join(cwd, 'AGENTS.md')
      const agentsWritten = write(agentsPath, agentsContent, opts.force)
      if (agentsWritten) {
        console.log(`  ${chalk.green('✓')}  AGENTS.md  ${chalk.dim(`(${lineCount(agentsContent)} lines)`)}`)
      }
    }

    // ── .ruler/ ──
    if (opts.ruler) {
      const rulerOutput = generateRulerFiles(ctx)
      for (const [relPath, content] of Object.entries(rulerOutput.files)) {
        const fullPath = join(cwd, relPath)
        const written = write(fullPath, content, opts.force)
        if (written) {
          console.log(`  ${chalk.green('✓')}  ${relPath}  ${chalk.dim('(ruler format)')}`)
        }
      }
      console.log()
      console.log(chalk.dim('  Run `ruler` to distribute rules to all your agent configs.'))
    }

    console.log()
    console.log(chalk.dim('  Tip: commit these files — they improve every AI session on this repo.'))
    console.log(chalk.dim('  Run `contextmd score` to audit the quality of your CLAUDE.md.'))

    if (opts.subscribe !== false) {
      await promptSubscribe()
    }
  })

// ── sync ──────────────────────────────────────────────────────────────────────

program
  .command('sync')
  .description('Regenerate CLAUDE.md and AGENTS.md from current repo state')
  .option('--ruler', 'also sync .ruler/ files')
  .action(async (opts) => {
    const cwd = process.cwd()
    const hasClaudeFile = existsSync(join(cwd, 'CLAUDE.md'))
    const hasAgentsFile = existsSync(join(cwd, 'AGENTS.md'))

    if (!hasClaudeFile && !hasAgentsFile) {
      console.log('No CLAUDE.md or AGENTS.md found. Run `contextmd init` first.')
      process.exit(1)
    }

    console.log('Syncing...')
    const ctx = await scanRepo(cwd)
    const { default: chalk } = await import('chalk')

    if (hasClaudeFile) {
      const content = generateClaude(ctx)
      writeFileSync(join(cwd, 'CLAUDE.md'), content, 'utf-8')
      console.log(`  ${chalk.green('✓')}  CLAUDE.md updated  ${chalk.dim(`(${lineCount(content)} lines)`)}`)
    }

    if (hasAgentsFile) {
      const content = generateAgents(ctx)
      writeFileSync(join(cwd, 'AGENTS.md'), content, 'utf-8')
      console.log(`  ${chalk.green('✓')}  AGENTS.md updated  ${chalk.dim(`(${lineCount(content)} lines)`)}`)
    }

    if (opts.ruler) {
      const rulerOutput = generateRulerFiles(ctx)
      for (const [relPath, content] of Object.entries(rulerOutput.files)) {
        writeFileSync(join(cwd, relPath), content, 'utf-8')
        console.log(`  ${chalk.green('✓')}  ${relPath} updated`)
      }
    }
  })

// ── score ─────────────────────────────────────────────────────────────────────

program
  .command('score')
  .description('Audit the quality of your CLAUDE.md against the 5 commit-readiness tests')
  .action(async () => {
    const cwd = process.cwd()
    const { default: chalk } = await import('chalk')
    const result = scoreClaudeFile(cwd)

    console.log(`\nCLAUDE.md quality score: ${chalk.bold(result.total)}/100\n`)

    for (const check of result.checks) {
      const icon = check.passed ? chalk.green('✓') : chalk.red('✗')
      const scoreStr = chalk.dim(`(${check.score} pts)`)
      console.log(`  ${icon}  ${check.name} ${scoreStr}`)
      if (!check.passed) {
        console.log(`     ${chalk.dim(check.feedback)}`)
      }
    }

    console.log()

    if (result.total >= 80) {
      console.log(chalk.green('  Strong CLAUDE.md — this file is working hard for you.'))
    } else if (result.total >= 60) {
      console.log(chalk.yellow('  Decent start — address the failing checks to improve agent accuracy.'))
    } else {
      console.log(chalk.red('  High risk of Claude ignoring this file. Run `contextmd init --force` to regenerate.'))
    }

    console.log()
    console.log(chalk.dim(`  Share your score: "My CLAUDE.md scored ${result.total}/100 with contextmd"`))
  })

program.parse()
