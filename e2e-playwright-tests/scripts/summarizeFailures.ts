import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'fs'

import type {
  JSONReport,
  JSONReportSpec,
  JSONReportSuite,
  JSONReportTest
} from '@playwright/test/reporter'

import { MOCKED_BROADCAST_ANNOTATION } from '../constants/annotations'

// Usage: ts-node scripts/summarizeFailures.ts <merged JSON report> <markdown output>
// NEEDS_JSON holds `toJSON(needs)` of the report job, so jobs that broke outside a test show too.
// The report is missing when no job uploaded test results, for example after a failed build.
// Only names are listed, because error messages can hold typed values like the keystore password.

/** Job results that mean the job broke. A job that hits its timeout ends as `cancelled` */
const BROKEN_JOB_RESULTS = ['failure', 'cancelled']

type JobResults = Record<string, { result: string }>

const collectSpecs = (suites: JSONReportSuite[]): JSONReportSpec[] =>
  suites.flatMap((suite) => [...suite.specs, ...collectSpecs(suite.suites ?? [])])

const isMocked = (test: JSONReportTest) =>
  test.results.some((result) =>
    result.annotations.some(({ type }) => type === MOCKED_BROADCAST_ANNOTATION)
  )

const listTests = (report: JSONReport, isListed: (test: JSONReportTest) => boolean) =>
  collectSpecs(report.suites).flatMap((spec) =>
    spec.tests
      .filter(isListed)
      .map((test) => `- ${spec.title} (${test.projectName}), \`${spec.file}:${spec.line}\``)
  )

const getBrokenJobs = (jobResults: JobResults) =>
  Object.entries(jobResults)
    .filter(([, { result }]) => BROKEN_JOB_RESULTS.includes(result))
    .map(([job, { result }]) => `- \`${job}\`: ${result}`)

const buildSummary = (report: JSONReport | null, jobResults: JobResults) => {
  const brokenJobs = getBrokenJobs(jobResults)
  const failedTests = report ? listTests(report, (test) => test.status === 'unexpected') : []
  const mockedTests = report ? listTests(report, isMocked) : []

  const lines = ['## E2E failures', '']

  if (brokenJobs.length) lines.push('Jobs that did not pass:', '', ...brokenJobs, '')

  if (!report) {
    lines.push('No test results were found.', '')
  } else if (failedTests.length) {
    lines.push('Failed tests:', '', ...failedTests, '')
  } else if (brokenJobs.length) {
    lines.push('No test failed, so the jobs above broke outside a test. See their logs.', '')
  } else {
    lines.push('No test failed.', '')
  }

  if (mockedTests.length) lines.push('### Mocked broadcast', '', ...mockedTests, '')

  return lines.join('\n')
}

const main = () => {
  const [reportPath, outputPath] = process.argv.slice(2)
  if (!reportPath || !outputPath) {
    throw new Error('Usage: summarizeFailures.ts <merged JSON report> <markdown output>')
  }

  const report: JSONReport | null = existsSync(reportPath)
    ? JSON.parse(readFileSync(reportPath, 'utf8'))
    : null
  const jobResults: JobResults = JSON.parse(process.env.NEEDS_JSON || '{}')
  const summary = buildSummary(report, jobResults)

  writeFileSync(outputPath, summary)

  const stepSummaryPath = process.env.GITHUB_STEP_SUMMARY
  if (stepSummaryPath) appendFileSync(stepSummaryPath, summary)
}

main()
