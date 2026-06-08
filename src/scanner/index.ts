import { scanPackage } from './package.js'
import { scanFilesystem, detectMcpServers } from './filesystem.js'
import { scanGit } from './git.js'
import { inferConventions } from './inference.js'
import type { RepoContext } from '../types.js'

export async function scanRepo(cwd: string): Promise<RepoContext> {
  const pkg = scanPackage(cwd)

  const [directories, git] = await Promise.all([
    Promise.resolve(scanFilesystem(cwd, pkg.stack)),
    scanGit(cwd),
  ])

  const mcpServers = detectMcpServers(cwd)
  const { conventions, doNots } = inferConventions(pkg.stack, pkg.allDeps)

  return {
    name: pkg.name,
    description: pkg.description,
    version: pkg.version,
    stack: pkg.stack,
    scripts: pkg.scripts,
    commands: pkg.commands,
    directories,
    git,
    conventions,
    doNots,
    mcpServers,
    hasDatabaseNotes: !!(pkg.stack.database && (pkg.commands.dbMigrate || pkg.stack.hasSupabaseLocal)),
    hasSupabaseLocal: pkg.stack.hasSupabaseLocal,
    cwd,
    allDeps: pkg.allDeps,
  }
}
