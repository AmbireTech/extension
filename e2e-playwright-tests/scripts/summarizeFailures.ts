import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'fs'

import type {
  JSONReport,
  JSONReportSpec,
  JSONReportSuite,
  JSONReportTest
} from '@playwright/test/reporter'

import { MOCKED_BROADCAST_ANNOTATION } from '../constants/annotations'
import mainConstants from '../constants/mainConstants'

// Usage: ts-node scripts/summarizeFailures.ts <merged JSON report> <markdown output>
// NEEDS_JSON holds `toJSON(needs)` of the report job, so jobs that broke outside a test show too.
// The report is missing when no job uploaded test results, for example after a failed build.
// Only names are listed, because error messages can hold typed values like the keystore password.

/** Job results that mean the job broke. A job that hits its timeout ends as `cancelled` */
const BROKEN_JOB_RESULTS = ['failure', 'cancelled']

// The JSON report drops the leading @ of a tag
const TX_TEST_TAG = mainConstants.txTestTag.replace('@', '')

type JobResults = Record<string, { result: string }>

type ReportTest = { spec: JSONReportSpec; test: JSONReportTest }

const collectSpecs = (suites: JSONReportSuite[]): JSONReportSpec[] =>
  suites.flatMap((suite) => [...suite.specs, ...collectSpecs(suite.suites ?? [])])

const collectTests = (report: JSONReport): ReportTest[] =>
  collectSpecs(report.suites).flatMap((spec) => spec.tests.map((test) => ({ spec, test })))

const formatTest = ({ spec, test }: ReportTest) =>
  `- ${spec.title} (${test.projectName}), \`${spec.file}:${spec.line}\``

/** Why the mock answered the broadcasts of `test`, once per reason. Empty when nothing was mocked. */
const getMockedBroadcastReasons = (test: JSONReportTest) => [
  ...new Set(
    test.results.flatMap((result) =>
      result.annotations
        .filter(({ type }) => type === MOCKED_BROADCAST_ANNOTATION)
        .map(({ description }) => description ?? '')
    )
  )
]

// Only the `@tx` tests, as they are the ones a mock keeps from sending their real transaction
const getMockedTxTests = (tests: ReportTest[]) =>
  tests.flatMap((reportTest) => {
    const reasons = getMockedBroadcastReasons(reportTest.test)
    if (!reportTest.spec.tags.includes(TX_TEST_TAG) || !reasons.length) return []

    return [`${formatTest(reportTest)}: ${reasons.join('; ')}`]
  })

const getBrokenJobs = (jobResults: JobResults) =>
  Object.entries(jobResults)
    .filter(([, { result }]) => BROKEN_JOB_RESULTS.includes(result))
    .map(([job, { result }]) => `- \`${job}\`: ${result}`)

const buildSummary = (report: JSONReport | null, jobResults: JobResults) => {
  const brokenJobs = getBrokenJobs(jobResults)
  const tests = report ? collectTests(report) : []
  const failedTests = tests.filter(({ test }) => test.status === 'unexpected').map(formatTest)
  const mockedTxTests = getMockedTxTests(tests)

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

  if (mockedTxTests.length) {
    lines.push('### `@tx` tests with a mocked broadcast', '', ...mockedTxTests, '')
  }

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
