import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'fs'
import { stripVTControlCharacters } from 'util'

import type {
  JSONReport,
  JSONReportSpec,
  JSONReportSuite,
  JSONReportTest
} from '@playwright/test/reporter'

// Usage: ts-node scripts/summarizeFailures.ts <merged JSON report> <markdown output>
// NEEDS_JSON holds `toJSON(needs)` of the report job, so failed jobs without test results show too.
// The report is missing when no job uploaded test results, for example after a failed build.

const MAX_ERROR_LENGTH = 1000
// Four backticks, so a code block inside an error message cannot close the fence
const CODE_FENCE = '````'
const FAILED_JOB_RESULT = 'failure'
/** Jobs that fail before any test runs, so the report has no test result for them */
const SETUP_JOBS = ['build', 'balance-check']

type JobResults = Record<string, { result: string }>

type SpecTest = { spec: JSONReportSpec; test: JSONReportTest }

const collectSpecs = (suites: JSONReportSuite[]): JSONReportSpec[] =>
  suites.flatMap((suite) => [...suite.specs, ...collectSpecs(suite.suites ?? [])])

const getErrorText = (test: JSONReportTest) => {
  const failedResult = test.results.find((result) => result.errors.length > 0)
  if (!failedResult) return ''

  const errorText = stripVTControlCharacters(
    failedResult.errors.map((error) => error.message).join('\n')
  ).trim()
  if (errorText.length <= MAX_ERROR_LENGTH) return errorText

  return `${errorText.slice(0, MAX_ERROR_LENGTH)}…`
}

const formatTestTitle = ({ spec, test }: SpecTest) =>
  `${spec.title} (${test.projectName}), \`${spec.file}:${spec.line}\``

const formatTestError = (specTest: SpecTest) => [
  `- ${formatTestTitle(specTest)}`,
  '',
  CODE_FENCE,
  getErrorText(specTest.test),
  CODE_FENCE,
  ''
]

const getFailedSetupJobs = (jobResults: JobResults) =>
  SETUP_JOBS.filter((job) => jobResults[job]?.result === FAILED_JOB_RESULT)

const buildSummary = (report: JSONReport | null, jobResults: JobResults) => {
  const specTests: SpecTest[] = collectSpecs(report?.suites ?? []).flatMap((spec) =>
    spec.tests.map((test) => ({ spec, test }))
  )
  const failed = specTests.filter(({ test }) => test.status === 'unexpected')
  const flaky = specTests.filter(({ test }) => test.status === 'flaky')
  const failedSetupJobs = getFailedSetupJobs(jobResults)

  const lines = ['## E2E failures', '']

  if (failedSetupJobs.length) {
    lines.push('Failed before the tests, see the job log:', '')
    failedSetupJobs.forEach((job) => lines.push(`- \`${job}\``))
    lines.push('')
  }

  if (!report) {
    lines.push('No test results were found.', '')
  } else if (failed.length) {
    lines.push(...failed.flatMap(formatTestError))
  } else {
    lines.push('No test failed.', '')
  }

  if (flaky.length) {
    lines.push('### Passed on a retry', '')
    lines.push(...flaky.flatMap(formatTestError))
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
