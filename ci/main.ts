import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { parseDocument } from 'yaml'

type Repository = {
  uri: string
  slug: string
  ranking: number
  suite?: string
  component?: string
  binary?: string
  bootstrap?: boolean
  aliases?: string[]
}

// The indexer rejects the whole list if one field has the wrong type
const fields: Record<string, (value: unknown) => boolean> = {
  uri: value => isText(value) && /^https?:$/.test(URL.parse(value)?.protocol ?? ''),
  slug: value => isText(value) && /^[\w.-]+$/.test(value),
  ranking: value => [1, 2, 3, 4].includes(value as number),
  suite: isText,
  component: isText,
  binary: isText,
  bootstrap: value => typeof value === 'boolean',
  aliases: value => Array.isArray(value) && value.every(isText),
}

const errors: string[] = []
const repositories: Repository[] = []
const seenSlugs = new Set<string>()
const seenSources = new Map<string, string>()

for (const file of (await readdir('configs/index-list')).sort()) {
  const document = parseDocument(await readFile(`configs/index-list/${file}`, 'utf8'))
  const problems = document.errors.length > 0
    ? [document.errors[0].message.split('\n')[0]]
    : findProblems(document.toJS() ?? {})

  if (problems.length > 0) {
    errors.push(...problems.map(problem => `${file}: ${problem}`))
    continue
  }

  const entry: Repository = document.toJS()
  const repository = {
    ...entry,
    uri: entry.uri.replace(/\/$/, ''),
    suite: entry.suite ?? './',
    bootstrap: entry.bootstrap ?? false,
  }

  const slug = repository.slug.toLowerCase()
  if (seenSlugs.has(slug)) {
    errors.push(`${file}: duplicate slug ${slug}`)
  }

  const source = JSON.stringify([repository.uri, repository.suite, repository.component])
  const existing = seenSources.get(source)
  if (existing) {
    console.warn(`! ${file}: same repository as ${existing}`)
  }

  seenSlugs.add(slug)
  seenSources.set(source, file)

  // Sorted keys keep the published JSON stable regardless of the YAML order
  repositories.push(Object.fromEntries(Object.entries(repository).sort()) as Repository)
}

if (errors.length > 0) {
  console.error(errors.map(error => `! ${error}`).join('\n'))
  process.exit(1)
}

repositories.sort((a, b) => a.slug.toLowerCase() < b.slug.toLowerCase() ? -1 : 1)
const piracyHosts = (await readdir('configs/piracy-list')).sort()

await mkdir('dist', { recursive: true })
await writeFile('dist/index-repositories.json', JSON.stringify(repositories))
await writeFile('dist/piracy-repositories.json', JSON.stringify(piracyHosts))
await cp('ci/index.html', 'dist/index.html')

console.log(`Wrote ${repositories.length} index and ${piracyHosts.length} piracy repositories`)

function isText(value: unknown): value is string {
  return typeof value === 'string' && value !== '' && value === value.trim()
}

function findProblems(entry: Record<string, unknown>) {
  const problems = ['uri', 'slug', 'ranking']
    .filter(key => entry[key] === undefined)
    .map(key => `missing ${key}`)

  for (const [key, value] of Object.entries(entry)) {
    if (!Object.hasOwn(fields, key)) {
      problems.push(`unknown key ${key}`)
      continue
    }

    if (!fields[key](value)) {
      problems.push(`invalid ${key}: ${JSON.stringify(value)}`)
    }
  }

  if (entry.component && !(entry.suite && entry.binary)) {
    problems.push('component requires a suite and a binary')
  }

  return problems
}
