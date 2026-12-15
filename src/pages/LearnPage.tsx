import { deployCicd } from '../topics/deploy/cicd'
import { infraDocker } from '../topics/infra/docker'
import { dlvGolive } from '../topics/delivery/golive'
import { dlvInterview } from '../topics/delivery/interview'
import { infraCloud } from '../topics/infra/cloud'
import { infraInstall } from '../topics/infra/install'
import { infraNetwork } from '../topics/infra/network'
import { infraServer } from '../topics/infra/server'
import { intSql } from '../topics/integration/sql'
import { Navigate, useParams } from 'react-router-dom'
import { SimLesson } from '../lesson/SimLesson'
import type { SimLessonData } from '../lesson/SimLesson'
import { AppShell } from '../shell/AppShell'
import { cors } from '../topics/cors/lesson'
import { csrf } from '../topics/csrf/lesson'
import { sqli } from '../topics/sqli/lesson'
import { eventLoop } from '../topics/eventloop/lesson'
import { httpCache } from '../topics/network/httpCache'
import { urlToPage } from '../topics/network/urlToPage'
import { tanstackQuery } from '../topics/query/lesson'
import { renderPipeline } from '../topics/rendering/lesson'
import { xssDefense } from '../topics/xss/lessons/defense'
import { xssDom } from '../topics/xss/lessons/dom'
import { xssReflected } from '../topics/xss/lessons/reflected'
import { xssStored } from '../topics/xss/lessons/stored'
import { deploySecrets } from '../topics/deploy/secrets'
import { deployNetwork } from '../topics/deploy/network'
import { deployInput } from '../topics/deploy/input'
import { deployHttpsLog } from '../topics/deploy/httpsLog'
import { deploySupplyChain } from '../topics/deploy/supplyChain'
import { intRest } from '../topics/integration/rest'
import { intEtl } from '../topics/integration/etl'
import { intSchedule } from '../topics/integration/schedule'
import { intSso } from '../topics/integration/sso'
import { intEnterprise } from '../topics/integration/enterprise'
import { aiPromptSkill } from '../topics/ai/promptSkill'
import { aiAgentLoop } from '../topics/ai/agentLoop'
import { aiRag } from '../topics/ai/rag'
import { aiErrors } from '../topics/ai/errors'
import { aiGuardrails } from '../topics/ai/guardrails'
import { aiSecurity } from '../topics/ai/security'

/** 課程 id → 課程內容。新增一堂課：寫好 SimLessonData 後在這裡掛上去 */
const LESSONS: Record<string, SimLessonData> = {
  'xss-stored': xssStored,
  'xss-reflected': xssReflected,
  'xss-dom': xssDom,
  'xss-defense': xssDefense,
  csrf,
  sqli,
  cors,
  'render-pipeline': renderPipeline,
  'event-loop': eventLoop,
  'url-to-page': urlToPage,
  'http-cache': httpCache,
  'tanstack-query': tanstackQuery,
  'deploy-secrets': deploySecrets,
  'deploy-network': deployNetwork,
  'deploy-input': deployInput,
  'deploy-https-log': deployHttpsLog,
  'deploy-supplychain': deploySupplyChain,
  'int-rest': intRest,
  'int-etl': intEtl,
  'int-schedule': intSchedule,
  'int-sso': intSso,
  'int-enterprise': intEnterprise,
  'ai-prompt-skill': aiPromptSkill,
  'ai-agent-loop': aiAgentLoop,
  'ai-rag': aiRag,
  'ai-errors': aiErrors,
  'ai-guardrails': aiGuardrails,
  'ai-security': aiSecurity,
  'int-sql': intSql,
  'dlv-interview': dlvInterview,
  'dlv-golive': dlvGolive,
  'infra-network': infraNetwork,
  'infra-server': infraServer,
  'infra-cloud': infraCloud,
  'infra-install': infraInstall,
  'infra-docker': infraDocker,
  'deploy-cicd': deployCicd,
}

/** 「學習」模式：依網址上的課程 id 顯示對應的課 */
export default function LearnPage() {
  const { id = '' } = useParams()
  const lesson = LESSONS[id]
  if (!lesson) return <Navigate to="/learn" replace />

  return (
    <AppShell mode="learn" activeId={id} layout="fill" title={lesson.title}>
      {/* key：換課時整個重來 */}
      <SimLesson key={id} data={lesson} />
    </AppShell>
  )
}
