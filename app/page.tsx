'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { getSchedule, getScheduleLogs, pauseSchedule, resumeSchedule, triggerScheduleNow, cronToHuman, listSchedules, type Schedule, type ExecutionLog } from '@/lib/scheduler'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  FiHome,
  FiClock,
  FiSettings,
  FiRefreshCw,
  FiDownload,
  FiSend,
  FiExternalLink,
  FiThumbsUp,
  FiThumbsDown,
  FiChevronDown,
  FiChevronUp,
  FiPlay,
  FiPause,
  FiTrash2,
  FiCheck,
  FiX,
  FiAlertCircle,
  FiFileText,
  FiMail,
  FiZap,
  FiTag,
  FiCalendar,
  FiGlobe,
  FiLoader,
  FiActivity,
  FiBookOpen
} from 'react-icons/fi'

// --- Agent IDs ---
const AGENT_IDS = {
  NEWS_DIGEST_COORDINATOR: '69995b9bbdf6b4ca4c1bed54',
  PDF_GENERATOR: '69995bb07929f75fa2684f6f',
  EMAIL_DELIVERY: '69995bbf0ab3a50ca248539b',
}

const SCHEDULE_ID = '69995bc6399dfadeac37e213'

// --- TypeScript Interfaces ---
interface Article {
  headline: string
  summary: string
  source: string
  url: string
  relevance_score: number
}

interface Category {
  category_name: string
  articles: Article[]
}

interface DigestResponse {
  status: string
  digest_title: string
  generated_date: string
  categories: Category[]
  total_articles: number
}

interface PDFResponse {
  status: string
  message: string
  pdf_title: string
  total_pages: number
  sections_included: string[]
}

interface EmailResponse {
  status: string
  message: string
  recipient_email: string
  email_subject: string
  sent_at: string
}

interface HistoryEntry {
  id: string
  date: string
  digest_title: string
  total_articles: number
  categories: Category[]
  topCategory: string
  delivered: boolean
  pdfUrl?: string
}

interface Preferences {
  categories: string[]
  topics: string
  adaptiveLearning: boolean
}

interface DeliverySettings {
  email: string
  deliveryHour: number
  timezone: string
}

// --- Constants ---
const ALL_CATEGORIES = [
  'World News', 'Technology', 'Business', 'Science',
  'Health', 'Sports', 'Entertainment', 'Positive News'
]

const TIMEZONES = [
  { value: 'America/New_York', label: 'Eastern Time (ET)' },
  { value: 'America/Chicago', label: 'Central Time (CT)' },
  { value: 'America/Denver', label: 'Mountain Time (MT)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { value: 'Europe/London', label: 'London (GMT)' },
  { value: 'Europe/Berlin', label: 'Berlin (CET)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { value: 'Asia/Kolkata', label: 'India (IST)' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST)' },
]

const SAMPLE_DIGEST: DigestResponse = {
  status: 'success',
  digest_title: 'Daily News Digest - February 21, 2026',
  generated_date: '2026-02-21',
  categories: [
    {
      category_name: 'Technology',
      articles: [
        {
          headline: 'AI Breakthrough in Climate Modeling Promises More Accurate Predictions',
          summary: 'Researchers at MIT have developed a new AI model that can predict climate patterns with 95% accuracy, potentially revolutionizing how we prepare for extreme weather events.',
          source: 'TechCrunch',
          url: 'https://techcrunch.com/2026/02/21/ai-climate-modeling',
          relevance_score: 9.5,
        },
        {
          headline: 'Quantum Computing Milestone: 1000-Qubit Processor Unveiled',
          summary: 'A major quantum computing firm has achieved a significant milestone by demonstrating a stable 1000-qubit processor, bringing practical quantum computing closer to reality.',
          source: 'Wired',
          url: 'https://wired.com/2026/02/21/quantum-milestone',
          relevance_score: 9.2,
        },
      ],
    },
    {
      category_name: 'World News',
      articles: [
        {
          headline: 'Global Climate Summit Reaches Historic Agreement on Emissions',
          summary: 'Representatives from 195 nations have agreed to a binding framework that sets aggressive carbon emission targets for the next decade, marking a turning point in international climate policy.',
          source: 'Reuters',
          url: 'https://reuters.com/2026/02/21/climate-summit',
          relevance_score: 9.8,
        },
        {
          headline: 'New Trade Partnership Announced Between Pacific Rim Nations',
          summary: 'A comprehensive economic partnership has been announced between several Pacific Rim nations, expected to boost regional trade by 30% over the next five years.',
          source: 'BBC News',
          url: 'https://bbc.com/2026/02/21/pacific-trade',
          relevance_score: 8.7,
        },
      ],
    },
    {
      category_name: 'Science',
      articles: [
        {
          headline: 'Mars Rover Discovers Evidence of Ancient Microbial Life',
          summary: 'NASA confirms that the Perseverance rover has found compelling chemical signatures consistent with ancient microbial activity in Jezero Crater sediment samples.',
          source: 'Nature',
          url: 'https://nature.com/2026/02/21/mars-discovery',
          relevance_score: 9.9,
        },
      ],
    },
    {
      category_name: 'Positive News',
      articles: [
        {
          headline: 'Reforestation Initiative Plants One Billion Trees Ahead of Schedule',
          summary: 'A global reforestation program has reached its one-billion-tree target two years early, restoring critical habitats across three continents.',
          source: 'The Guardian',
          url: 'https://theguardian.com/2026/02/21/reforestation',
          relevance_score: 9.1,
        },
      ],
    },
  ],
  total_articles: 7,
}

// --- Helpers ---
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function getStoredPreferences(): Preferences {
  if (typeof window === 'undefined') return { categories: ['Technology', 'World News', 'Science'], topics: '', adaptiveLearning: true }
  try {
    const stored = localStorage.getItem('newsDigest_preferences')
    if (stored) return JSON.parse(stored)
  } catch {}
  return { categories: ['Technology', 'World News', 'Science'], topics: '', adaptiveLearning: true }
}

function getStoredDelivery(): DeliverySettings {
  if (typeof window === 'undefined') return { email: '', deliveryHour: 7, timezone: 'America/New_York' }
  try {
    const stored = localStorage.getItem('newsDigest_delivery')
    if (stored) return JSON.parse(stored)
  } catch {}
  return { email: '', deliveryHour: 7, timezone: 'America/New_York' }
}

function getStoredHistory(): HistoryEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const stored = localStorage.getItem('newsDigest_history')
    if (stored) return JSON.parse(stored)
  } catch {}
  return []
}

function savePreferences(prefs: Preferences) {
  try { localStorage.setItem('newsDigest_preferences', JSON.stringify(prefs)) } catch {}
}

function saveDelivery(delivery: DeliverySettings) {
  try { localStorage.setItem('newsDigest_delivery', JSON.stringify(delivery)) } catch {}
}

function saveHistory(history: HistoryEntry[]) {
  try { localStorage.setItem('newsDigest_history', JSON.stringify(history)) } catch {}
}

// --- ErrorBoundary ---
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// --- Sub-Components ---

function AgentStatusIndicator({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: AGENT_IDS.NEWS_DIGEST_COORDINATOR, name: 'News Digest Coordinator', desc: 'Orchestrates news gathering and compilation' },
    { id: AGENT_IDS.PDF_GENERATOR, name: 'PDF Generator', desc: 'Generates downloadable PDF digest' },
    { id: AGENT_IDS.EMAIL_DELIVERY, name: 'Email Delivery', desc: 'Sends digest via Gmail' },
  ]

  return (
    <Card className="border border-border bg-card">
      <CardHeader className="p-4 pb-2">
        <CardTitle className="text-xs font-sans font-medium tracking-tight uppercase text-muted-foreground flex items-center gap-2">
          <FiActivity className="w-3 h-3" />
          Agent Status
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="space-y-2">
          {agents.map((agent) => (
            <div key={agent.id} className="flex items-center gap-2 text-xs">
              <div className={`w-2 h-2 flex-shrink-0 ${activeAgentId === agent.id ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
              <span className={`font-medium ${activeAgentId === agent.id ? 'text-foreground' : 'text-muted-foreground'}`}>{agent.name}</span>
              <span className="text-muted-foreground/60 hidden md:inline">-- {agent.desc}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function ArticleCard({ article, onThumbUp, onThumbDown }: { article: Article; onThumbUp: () => void; onThumbDown: () => void }) {
  return (
    <div className="border border-border bg-card p-5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-serif font-bold text-base tracking-tight leading-snug flex-1">{article.headline}</h3>
        {article.url && (
          <a href={article.url} target="_blank" rel="noopener noreferrer" className="flex-shrink-0 text-muted-foreground hover:text-foreground transition-colors">
            <FiExternalLink className="w-4 h-4" />
          </a>
        )}
      </div>
      <p className="text-sm text-muted-foreground leading-relaxed line-clamp-2">{article.summary}</p>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs font-sans font-normal border-border">{article.source}</Badge>
          {(article.relevance_score ?? 0) > 0 && (
            <span className="text-xs text-muted-foreground">{article.relevance_score}/10</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button onClick={onThumbUp} className="p-1.5 text-muted-foreground hover:text-foreground transition-colors" aria-label="More like this">
            <FiThumbsUp className="w-3.5 h-3.5" />
          </button>
          <button onClick={onThumbDown} className="p-1.5 text-muted-foreground hover:text-foreground transition-colors" aria-label="Less like this">
            <FiThumbsDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}

function CategorySection({ category, defaultOpen }: { category: Category; defaultOpen: boolean }) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  const articles = Array.isArray(category?.articles) ? category.articles : []

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <button className="w-full flex items-center justify-between p-4 border border-border bg-secondary/50 hover:bg-secondary transition-colors">
          <div className="flex items-center gap-3">
            <FiBookOpen className="w-4 h-4 text-muted-foreground" />
            <span className="font-serif font-bold text-sm tracking-tight">{category?.category_name ?? 'Uncategorized'}</span>
            <Badge variant="secondary" className="text-xs font-mono">{articles.length}</Badge>
          </div>
          {isOpen ? <FiChevronUp className="w-4 h-4 text-muted-foreground" /> : <FiChevronDown className="w-4 h-4 text-muted-foreground" />}
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="space-y-0">
          {articles.map((article, idx) => (
            <ArticleCard
              key={idx}
              article={article}
              onThumbUp={() => {}}
              onThumbDown={() => {}}
            />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

function DigestSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-3/4 bg-muted" />
      <Skeleton className="h-4 w-1/2 bg-muted" />
      <Separator />
      {[1, 2, 3].map((i) => (
        <div key={i} className="space-y-3 p-4 border border-border">
          <Skeleton className="h-5 w-1/3 bg-muted" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-full bg-muted" />
            <Skeleton className="h-4 w-5/6 bg-muted" />
            <Skeleton className="h-4 w-2/3 bg-muted" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-6 w-full bg-muted" />
            <Skeleton className="h-4 w-4/5 bg-muted" />
            <Skeleton className="h-4 w-1/2 bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}

// --- Dashboard Screen ---
function DashboardScreen({
  digest,
  loading,
  activeAgentId,
  statusMessage,
  onGenerate,
  onDownloadPDF,
  onSendEmail,
  pdfLoading,
  emailLoading,
  pdfStatus,
  emailStatus,
  schedule,
  scheduleLoading,
}: {
  digest: DigestResponse | null
  loading: boolean
  activeAgentId: string | null
  statusMessage: string
  onGenerate: () => void
  onDownloadPDF: () => void
  onSendEmail: () => void
  pdfLoading: boolean
  emailLoading: boolean
  pdfStatus: string
  emailStatus: string
  schedule: Schedule | null
  scheduleLoading: boolean
}) {
  const categories = Array.isArray(digest?.categories) ? digest.categories : []
  const totalArticles = digest?.total_articles ?? 0

  return (
    <div className="space-y-6">
      {/* Header & CTA */}
      <div className="border border-border bg-card p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="font-serif font-bold text-2xl tracking-tight">Today's Digest</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Curated news tailored to your interests, delivered fresh.
            </p>
          </div>
          <Button
            onClick={onGenerate}
            disabled={loading}
            className="bg-primary text-primary-foreground hover:bg-primary/90 font-sans font-medium text-sm px-6 py-2.5 h-auto"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <FiLoader className="w-4 h-4 animate-spin" />
                Generating...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <FiRefreshCw className="w-4 h-4" />
                Generate News Digest
              </span>
            )}
          </Button>
        </div>

        {/* Status Row */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          {digest && (
            <span className="flex items-center gap-1.5">
              <FiCalendar className="w-3 h-3" />
              Last generated: {digest.generated_date ?? 'Just now'}
            </span>
          )}
          {schedule && !scheduleLoading && (
            <>
              <Separator orientation="vertical" className="h-3" />
              <span className="flex items-center gap-1.5">
                <FiClock className="w-3 h-3" />
                Next run: {schedule.next_run_time ? new Date(schedule.next_run_time).toLocaleString() : 'Not scheduled'}
              </span>
              <Badge variant={schedule.is_active ? 'default' : 'secondary'} className="text-xs font-mono px-2 py-0.5">
                {schedule.is_active ? 'Active' : 'Paused'}
              </Badge>
            </>
          )}
          {scheduleLoading && (
            <span className="flex items-center gap-1.5"><FiLoader className="w-3 h-3 animate-spin" /> Loading schedule...</span>
          )}
        </div>
      </div>

      {/* Status / Loading */}
      {statusMessage && (
        <div className="border border-border bg-secondary/30 p-4 text-sm text-muted-foreground flex items-center gap-2">
          <FiAlertCircle className="w-4 h-4 flex-shrink-0" />
          {statusMessage}
        </div>
      )}

      {loading && <DigestSkeleton />}

      {/* Digest Preview */}
      {!loading && digest && (
        <div className="space-y-1">
          <div className="border border-border bg-card p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="font-serif font-bold text-xl tracking-tight">{digest.digest_title ?? 'Daily News Digest'}</h2>
              <span className="text-xs text-muted-foreground font-mono">{totalArticles} articles</span>
            </div>
            {digest.generated_date && (
              <p className="text-xs text-muted-foreground mt-1">{digest.generated_date}</p>
            )}
          </div>

          {categories.map((cat, idx) => (
            <CategorySection key={idx} category={cat} defaultOpen={idx === 0} />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !digest && (
        <div className="border border-border border-dashed bg-card p-12 text-center space-y-3">
          <FiFileText className="w-10 h-10 text-muted-foreground/40 mx-auto" />
          <h3 className="font-serif font-bold text-lg tracking-tight">No digest generated yet</h3>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">
            Click "Generate News Digest" to compile today's top stories based on your interests.
          </p>
        </div>
      )}

      {/* Action Bar */}
      {!loading && digest && (
        <div className="border border-border bg-card p-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Button
              onClick={onSendEmail}
              disabled={emailLoading}
              variant="outline"
              className="flex-1 sm:flex-none font-sans text-sm h-10"
            >
              {emailLoading ? (
                <span className="flex items-center gap-2"><FiLoader className="w-4 h-4 animate-spin" /> Sending...</span>
              ) : (
                <span className="flex items-center gap-2"><FiSend className="w-4 h-4" /> Send to Email</span>
              )}
            </Button>
            <Button
              onClick={onDownloadPDF}
              disabled={pdfLoading}
              variant="outline"
              className="flex-1 sm:flex-none font-sans text-sm h-10"
            >
              {pdfLoading ? (
                <span className="flex items-center gap-2"><FiLoader className="w-4 h-4 animate-spin" /> Generating PDF...</span>
              ) : (
                <span className="flex items-center gap-2"><FiDownload className="w-4 h-4" /> Download PDF</span>
              )}
            </Button>
            <div className="flex-1" />
            {pdfStatus && (
              <span className={`text-xs flex items-center gap-1.5 ${pdfStatus.includes('success') || pdfStatus.includes('opened') ? 'text-green-700' : 'text-destructive'}`}>
                {pdfStatus.includes('success') || pdfStatus.includes('opened') ? <FiCheck className="w-3 h-3" /> : <FiX className="w-3 h-3" />}
                {pdfStatus}
              </span>
            )}
            {emailStatus && (
              <span className={`text-xs flex items-center gap-1.5 ${emailStatus.includes('success') || emailStatus.includes('sent') ? 'text-green-700' : 'text-destructive'}`}>
                {emailStatus.includes('success') || emailStatus.includes('sent') ? <FiCheck className="w-3 h-3" /> : <FiX className="w-3 h-3" />}
                {emailStatus}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// --- Digest History Screen ---
function DigestHistoryScreen({
  history,
  onRedownloadPDF,
  onResendEmail,
  pdfLoading,
  emailLoading,
}: {
  history: HistoryEntry[]
  onRedownloadPDF: (entry: HistoryEntry) => void
  onResendEmail: (entry: HistoryEntry) => void
  pdfLoading: boolean
  emailLoading: boolean
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null)

  if (history.length === 0) {
    return (
      <div className="border border-border border-dashed bg-card p-12 text-center space-y-3">
        <FiClock className="w-10 h-10 text-muted-foreground/40 mx-auto" />
        <h3 className="font-serif font-bold text-lg tracking-tight">No history yet</h3>
        <p className="text-sm text-muted-foreground max-w-sm mx-auto">
          Generated digests will appear here. Go to the Dashboard to create your first digest.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h2 className="font-serif font-bold text-xl tracking-tight">Digest History</h2>
        <span className="text-xs text-muted-foreground font-mono">{history.length} entries</span>
      </div>
      <div className="space-y-0">
        {history.map((entry) => {
          const isExpanded = expandedId === entry.id
          const categories = Array.isArray(entry?.categories) ? entry.categories : []
          return (
            <div key={entry.id} className="border border-border bg-card">
              <button
                onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                className="w-full p-4 flex items-center justify-between text-left hover:bg-secondary/30 transition-colors"
              >
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="flex-shrink-0">
                    <FiFileText className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-serif font-bold text-sm tracking-tight truncate">{entry.digest_title ?? entry.date}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-muted-foreground">{entry.date}</span>
                      <span className="text-xs text-muted-foreground">{entry.total_articles} articles</span>
                      {entry.topCategory && (
                        <Badge variant="outline" className="text-xs font-sans">{entry.topCategory}</Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Badge variant={entry.delivered ? 'default' : 'secondary'} className="text-xs px-2 py-0.5">
                      {entry.delivered ? 'Delivered' : 'Not sent'}
                    </Badge>
                    {isExpanded ? <FiChevronUp className="w-4 h-4" /> : <FiChevronDown className="w-4 h-4" />}
                  </div>
                </div>
              </button>

              {isExpanded && (
                <div className="border-t border-border p-4 space-y-3">
                  {categories.map((cat, idx) => {
                    const articles = Array.isArray(cat?.articles) ? cat.articles : []
                    return (
                      <div key={idx}>
                        <h4 className="font-serif font-bold text-sm tracking-tight mb-2 flex items-center gap-2">
                          <FiTag className="w-3 h-3 text-muted-foreground" />
                          {cat?.category_name ?? 'Category'}
                        </h4>
                        {articles.map((art, artIdx) => (
                          <div key={artIdx} className="ml-5 mb-2 pb-2 border-b border-border last:border-b-0">
                            <div className="flex items-start gap-2">
                              <p className="text-sm font-medium flex-1">{art.headline}</p>
                              {art.url && (
                                <a href={art.url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground flex-shrink-0">
                                  <FiExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">{art.summary}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant="outline" className="text-xs font-sans">{art.source}</Badge>
                              {(art.relevance_score ?? 0) > 0 && (
                                <span className="text-xs text-muted-foreground">{art.relevance_score}/10</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  })}
                  <Separator />
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => onRedownloadPDF(entry)}
                      variant="outline"
                      size="sm"
                      disabled={pdfLoading}
                      className="text-xs h-8"
                    >
                      {pdfLoading ? <FiLoader className="w-3 h-3 animate-spin mr-1" /> : <FiDownload className="w-3 h-3 mr-1" />}
                      Re-download PDF
                    </Button>
                    <Button
                      onClick={() => onResendEmail(entry)}
                      variant="outline"
                      size="sm"
                      disabled={emailLoading}
                      className="text-xs h-8"
                    >
                      {emailLoading ? <FiLoader className="w-3 h-3 animate-spin mr-1" /> : <FiMail className="w-3 h-3 mr-1" />}
                      Resend Email
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// --- Settings Screen ---
function SettingsScreen({
  preferences,
  delivery,
  onPreferencesChange,
  onDeliveryChange,
  schedule,
  scheduleLoading,
  executionLogs,
  onToggleSchedule,
  onTriggerNow,
  onRefreshSchedule,
  scheduleActionStatus,
}: {
  preferences: Preferences
  delivery: DeliverySettings
  onPreferencesChange: (prefs: Preferences) => void
  onDeliveryChange: (del: DeliverySettings) => void
  schedule: Schedule | null
  scheduleLoading: boolean
  executionLogs: ExecutionLog[]
  onToggleSchedule: () => void
  onTriggerNow: () => void
  onRefreshSchedule: () => void
  scheduleActionStatus: string
}) {
  return (
    <div className="space-y-6">
      <h2 className="font-serif font-bold text-xl tracking-tight">Settings</h2>

      {/* Interest Preferences */}
      <Card className="border border-border bg-card">
        <CardHeader className="p-6 pb-4">
          <CardTitle className="font-serif font-bold text-base tracking-tight flex items-center gap-2">
            <FiTag className="w-4 h-4" />
            Interest Preferences
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Select categories and topics to personalize your digest.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 pt-0 space-y-4">
          <div>
            <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2 block">Categories</Label>
            <div className="flex flex-wrap gap-2">
              {ALL_CATEGORIES.map((cat) => {
                const isActive = preferences.categories.includes(cat)
                return (
                  <button
                    key={cat}
                    onClick={() => {
                      const newCats = isActive
                        ? preferences.categories.filter((c) => c !== cat)
                        : [...preferences.categories, cat]
                      onPreferencesChange({ ...preferences, categories: newCats })
                    }}
                    className={`px-3 py-1.5 text-xs font-sans font-medium border transition-colors ${isActive ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-foreground border-border hover:bg-secondary'}`}
                  >
                    {cat}
                  </button>
                )
              })}
            </div>
          </div>
          <div>
            <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2 block">Custom Topics</Label>
            <Textarea
              value={preferences.topics}
              onChange={(e) => onPreferencesChange({ ...preferences, topics: e.target.value })}
              placeholder="e.g., renewable energy, space exploration, artificial intelligence"
              className="font-sans text-sm border-border bg-card min-h-[80px]"
            />
          </div>
        </CardContent>
      </Card>

      {/* Delivery Settings */}
      <Card className="border border-border bg-card">
        <CardHeader className="p-6 pb-4">
          <CardTitle className="font-serif font-bold text-base tracking-tight flex items-center gap-2">
            <FiMail className="w-4 h-4" />
            Delivery Settings
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Configure how and when your digest is delivered.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 pt-0 space-y-4">
          <div>
            <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2 block">Email Address</Label>
            <Input
              type="email"
              value={delivery.email}
              onChange={(e) => onDeliveryChange({ ...delivery, email: e.target.value })}
              placeholder="your@email.com"
              className="font-sans text-sm border-border bg-card"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2 block">Delivery Hour</Label>
              <Select
                value={String(delivery.deliveryHour)}
                onValueChange={(v) => onDeliveryChange({ ...delivery, deliveryHour: parseInt(v, 10) })}
              >
                <SelectTrigger className="font-sans text-sm border-border bg-card">
                  <SelectValue placeholder="Select hour" />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 24 }, (_, i) => (
                    <SelectItem key={i} value={String(i)}>
                      {i === 0 ? '12:00 AM' : i < 12 ? `${i}:00 AM` : i === 12 ? '12:00 PM' : `${i - 12}:00 PM`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2 block">Timezone</Label>
              <Select
                value={delivery.timezone}
                onValueChange={(v) => onDeliveryChange({ ...delivery, timezone: v })}
              >
                <SelectTrigger className="font-sans text-sm border-border bg-card">
                  <SelectValue placeholder="Select timezone" />
                </SelectTrigger>
                <SelectContent>
                  {TIMEZONES.map((tz) => (
                    <SelectItem key={tz.value} value={tz.value}>
                      {tz.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Schedule Management */}
      <Card className="border border-border bg-card">
        <CardHeader className="p-6 pb-4">
          <CardTitle className="font-serif font-bold text-base tracking-tight flex items-center gap-2">
            <FiCalendar className="w-4 h-4" />
            Schedule Management
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Manage automated daily digest generation and delivery.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 pt-0 space-y-4">
          {scheduleLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-5 w-1/2 bg-muted" />
              <Skeleton className="h-4 w-2/3 bg-muted" />
              <Skeleton className="h-8 w-1/3 bg-muted" />
            </div>
          ) : schedule ? (
            <>
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <Badge variant={schedule.is_active ? 'default' : 'secondary'} className="text-xs font-mono px-2 py-0.5">
                    {schedule.is_active ? 'Active' : 'Paused'}
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    {schedule.cron_expression ? cronToHuman(schedule.cron_expression) : 'No schedule set'}
                  </span>
                </div>
                {schedule.next_run_time && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <FiClock className="w-3 h-3" />
                    Next run: {new Date(schedule.next_run_time).toLocaleString()}
                  </p>
                )}
                {schedule.last_run_at && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <FiCheck className="w-3 h-3" />
                    Last run: {new Date(schedule.last_run_at).toLocaleString()}
                    {schedule.last_run_success !== null && (
                      <Badge variant={schedule.last_run_success ? 'default' : 'destructive'} className="text-xs ml-1">
                        {schedule.last_run_success ? 'Success' : 'Failed'}
                      </Badge>
                    )}
                  </p>
                )}
                {schedule.timezone && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <FiGlobe className="w-3 h-3" />
                    Timezone: {schedule.timezone}
                  </p>
                )}
              </div>
              <Separator />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  onClick={onToggleSchedule}
                  variant="outline"
                  size="sm"
                  className="text-xs h-8"
                >
                  {schedule.is_active ? (
                    <span className="flex items-center gap-1.5"><FiPause className="w-3 h-3" /> Pause Schedule</span>
                  ) : (
                    <span className="flex items-center gap-1.5"><FiPlay className="w-3 h-3" /> Resume Schedule</span>
                  )}
                </Button>
                <Button
                  onClick={onTriggerNow}
                  variant="outline"
                  size="sm"
                  className="text-xs h-8"
                >
                  <span className="flex items-center gap-1.5"><FiZap className="w-3 h-3" /> Run Now</span>
                </Button>
                <Button
                  onClick={onRefreshSchedule}
                  variant="outline"
                  size="sm"
                  className="text-xs h-8"
                >
                  <span className="flex items-center gap-1.5"><FiRefreshCw className="w-3 h-3" /> Refresh</span>
                </Button>
              </div>
              {scheduleActionStatus && (
                <p className={`text-xs flex items-center gap-1.5 ${scheduleActionStatus.includes('success') || scheduleActionStatus.includes('Success') ? 'text-green-700' : scheduleActionStatus.includes('Error') || scheduleActionStatus.includes('Failed') ? 'text-destructive' : 'text-muted-foreground'}`}>
                  <FiAlertCircle className="w-3 h-3" />
                  {scheduleActionStatus}
                </p>
              )}

              {/* Execution Logs */}
              {Array.isArray(executionLogs) && executionLogs.length > 0 && (
                <div className="space-y-2 mt-4">
                  <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Recent Executions</h4>
                  <div className="space-y-1">
                    {executionLogs.map((log) => (
                      <div key={log.id} className="flex items-center gap-3 py-2 px-3 border border-border text-xs">
                        <div className={`w-2 h-2 flex-shrink-0 ${log.success ? 'bg-green-500' : 'bg-destructive'}`} />
                        <span className="text-muted-foreground font-mono flex-shrink-0">
                          {new Date(log.executed_at).toLocaleString()}
                        </span>
                        <span className={`flex-1 truncate ${log.success ? 'text-foreground' : 'text-destructive'}`}>
                          {log.success ? 'Completed successfully' : (log.error_message ?? 'Failed')}
                        </span>
                        <span className="text-muted-foreground font-mono flex-shrink-0">
                          Attempt {log.attempt}/{log.max_attempts}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Unable to load schedule information.</p>
          )}
        </CardContent>
      </Card>

      {/* Engagement Preferences */}
      <Card className="border border-border bg-card">
        <CardHeader className="p-6 pb-4">
          <CardTitle className="font-serif font-bold text-base tracking-tight flex items-center gap-2">
            <FiZap className="w-4 h-4" />
            Engagement Preferences
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Control how the digest learns from your reading behavior.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 pt-0 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Adaptive Learning</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Improve recommendations based on your thumbs up/down feedback.
              </p>
            </div>
            <Switch
              checked={preferences.adaptiveLearning}
              onCheckedChange={(checked) => onPreferencesChange({ ...preferences, adaptiveLearning: checked })}
            />
          </div>
          <Separator />
          <Button
            variant="outline"
            size="sm"
            className="text-xs h-8"
            onClick={() => {
              onPreferencesChange({ categories: ['Technology', 'World News', 'Science'], topics: '', adaptiveLearning: true })
            }}
          >
            <span className="flex items-center gap-1.5"><FiTrash2 className="w-3 h-3" /> Reset All Preferences</span>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

// --- Main Page ---
export default function Page() {
  // Navigation
  const [activeScreen, setActiveScreen] = useState<'dashboard' | 'history' | 'settings'>('dashboard')

  // Sample Data
  const [showSampleData, setShowSampleData] = useState(false)

  // Digest
  const [digest, setDigest] = useState<DigestResponse | null>(null)
  const [digestLoading, setDigestLoading] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // PDF / Email
  const [pdfLoading, setPdfLoading] = useState(false)
  const [emailLoading, setEmailLoading] = useState(false)
  const [pdfStatus, setPdfStatus] = useState('')
  const [emailStatus, setEmailStatus] = useState('')

  // Settings
  const [preferences, setPreferences] = useState<Preferences>({ categories: ['Technology', 'World News', 'Science'], topics: '', adaptiveLearning: true })
  const [delivery, setDelivery] = useState<DeliverySettings>({ email: '', deliveryHour: 7, timezone: 'America/New_York' })

  // History
  const [history, setHistory] = useState<HistoryEntry[]>([])

  // Schedule
  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [executionLogs, setExecutionLogs] = useState<ExecutionLog[]>([])
  const [scheduleActionStatus, setScheduleActionStatus] = useState('')

  // Hydration flag
  const [mounted, setMounted] = useState(false)

  // Load from localStorage on mount
  useEffect(() => {
    setMounted(true)
    setPreferences(getStoredPreferences())
    setDelivery(getStoredDelivery())
    setHistory(getStoredHistory())
  }, [])

  // Load schedule on mount
  const loadSchedule = useCallback(async () => {
    setScheduleLoading(true)
    try {
      const result = await getSchedule(SCHEDULE_ID)
      if (result.success && result.schedule) {
        setSchedule(result.schedule)
      }
    } catch {}
    setScheduleLoading(false)
  }, [])

  const loadExecutionLogs = useCallback(async () => {
    try {
      const result = await getScheduleLogs(SCHEDULE_ID, { limit: 5 })
      if (result.success && Array.isArray(result.executions)) {
        setExecutionLogs(result.executions)
      }
    } catch {}
  }, [])

  useEffect(() => {
    loadSchedule()
    loadExecutionLogs()
  }, [loadSchedule, loadExecutionLogs])

  // Save preferences on change
  useEffect(() => {
    if (mounted) savePreferences(preferences)
  }, [preferences, mounted])

  useEffect(() => {
    if (mounted) saveDelivery(delivery)
  }, [delivery, mounted])

  useEffect(() => {
    if (mounted) saveHistory(history)
  }, [history, mounted])

  // Apply sample data
  useEffect(() => {
    if (showSampleData && !digest) {
      setDigest(SAMPLE_DIGEST)
    } else if (!showSampleData && digest === SAMPLE_DIGEST) {
      setDigest(null)
    }
  }, [showSampleData, digest])

  // --- Handlers ---

  const handleGenerate = async () => {
    setDigestLoading(true)
    setStatusMessage('Coordinating news gathering across sources...')
    setPdfStatus('')
    setEmailStatus('')
    setActiveAgentId(AGENT_IDS.NEWS_DIGEST_COORDINATOR)

    try {
      const catList = preferences.categories.length > 0 ? preferences.categories.join(', ') : 'Technology, World News, Science'
      const topicStr = preferences.topics || 'trending headlines'
      const message = `Generate today's daily news digest. User preferences: categories: ${catList}. Topics: ${topicStr}. Focus on trending, most-viewed headlines and positive current affairs.`

      const result = await callAIAgent(message, AGENT_IDS.NEWS_DIGEST_COORDINATOR)
      setActiveAgentId(null)

      if (result.success) {
        const digestData = result?.response?.result as DigestResponse
        setDigest(digestData)
        setStatusMessage('')

        // Save to history
        const categories = Array.isArray(digestData?.categories) ? digestData.categories : []
        const topCat = categories.length > 0 ? (categories[0]?.category_name ?? 'General') : 'General'
        const entry: HistoryEntry = {
          id: `${Date.now()}`,
          date: digestData?.generated_date ?? new Date().toLocaleDateString(),
          digest_title: digestData?.digest_title ?? 'Daily News Digest',
          total_articles: digestData?.total_articles ?? 0,
          categories: categories,
          topCategory: topCat,
          delivered: false,
        }
        setHistory((prev) => [entry, ...prev])
      } else {
        setStatusMessage(`Error: ${result?.error ?? 'Failed to generate digest. Please try again.'}`)
      }
    } catch (err) {
      setStatusMessage('Error: Network error. Please check your connection and try again.')
      setActiveAgentId(null)
    }

    setDigestLoading(false)
  }

  const handleDownloadPDF = async (digestData?: DigestResponse) => {
    const data = digestData ?? digest
    if (!data) return

    setPdfLoading(true)
    setPdfStatus('')
    setActiveAgentId(AGENT_IDS.PDF_GENERATOR)

    try {
      const message = `Generate a clean, readable PDF for this news digest: ${JSON.stringify(data)}`
      const pdfResult = await callAIAgent(message, AGENT_IDS.PDF_GENERATOR)
      setActiveAgentId(null)

      if (pdfResult.success) {
        const pdfData = pdfResult?.response?.result as PDFResponse
        const files = Array.isArray(pdfResult?.module_outputs?.artifact_files) ? pdfResult.module_outputs.artifact_files : []
        const pdfUrl = files[0]?.file_url

        if (pdfUrl) {
          window.open(pdfUrl, '_blank')
          setPdfStatus(`PDF opened -- ${pdfData?.pdf_title ?? 'Daily Digest'} (${pdfData?.total_pages ?? 0} pages)`)
        } else {
          setPdfStatus(pdfData?.message ?? 'PDF generated successfully')
        }
      } else {
        setPdfStatus(`Error: ${pdfResult?.error ?? 'Failed to generate PDF'}`)
      }
    } catch {
      setPdfStatus('Error: Network error generating PDF')
      setActiveAgentId(null)
    }

    setPdfLoading(false)
  }

  const handleSendEmail = async (digestData?: DigestResponse) => {
    const data = digestData ?? digest
    if (!data) return

    const userEmail = delivery.email
    if (!userEmail) {
      setEmailStatus('Error: Please configure your email in Settings first')
      return
    }

    setEmailLoading(true)
    setEmailStatus('')
    setActiveAgentId(AGENT_IDS.EMAIL_DELIVERY)

    try {
      const dateStr = data?.generated_date ?? new Date().toLocaleDateString()
      const message = `Send the daily news digest PDF to ${userEmail}. Subject: Your Daily News Digest - ${dateStr}. Include the following digest content: ${JSON.stringify(data)}`
      const emailResult = await callAIAgent(message, AGENT_IDS.EMAIL_DELIVERY)
      setActiveAgentId(null)

      if (emailResult.success) {
        const emailData = emailResult?.response?.result as EmailResponse
        setEmailStatus(`Email sent successfully to ${emailData?.recipient_email ?? userEmail}`)

        // Update history entry
        setHistory((prev) =>
          prev.map((entry, idx) => (idx === 0 ? { ...entry, delivered: true } : entry))
        )
      } else {
        setEmailStatus(`Error: ${emailResult?.error ?? 'Failed to send email'}`)
      }
    } catch {
      setEmailStatus('Error: Network error sending email')
      setActiveAgentId(null)
    }

    setEmailLoading(false)
  }

  const handleToggleSchedule = async () => {
    if (!schedule) return
    setScheduleActionStatus('Processing...')
    try {
      if (schedule.is_active) {
        await pauseSchedule(SCHEDULE_ID)
        setScheduleActionStatus('Schedule paused successfully')
      } else {
        await resumeSchedule(SCHEDULE_ID)
        setScheduleActionStatus('Schedule resumed successfully')
      }
      // Refresh schedule list to sync UI state
      const refreshResult = await listSchedules()
      if (refreshResult.success && Array.isArray(refreshResult.schedules)) {
        const updated = refreshResult.schedules.find((s) => s.id === SCHEDULE_ID)
        if (updated) setSchedule(updated)
      }
    } catch {
      setScheduleActionStatus('Error: Failed to toggle schedule')
    }
  }

  const handleTriggerNow = async () => {
    setScheduleActionStatus('Triggering manual run...')
    try {
      const result = await triggerScheduleNow(SCHEDULE_ID)
      if (result.success) {
        setScheduleActionStatus('Manual run triggered successfully')
      } else {
        setScheduleActionStatus(`Error: ${result?.error ?? 'Failed to trigger'}`)
      }
    } catch {
      setScheduleActionStatus('Error: Failed to trigger schedule')
    }
  }

  const handleRefreshSchedule = async () => {
    setScheduleActionStatus('')
    await loadSchedule()
    await loadExecutionLogs()
    setScheduleActionStatus('Schedule data refreshed')
  }

  const handlePreferencesChange = (newPrefs: Preferences) => {
    setPreferences(newPrefs)
  }

  const handleDeliveryChange = (newDelivery: DeliverySettings) => {
    setDelivery(newDelivery)
  }

  const navItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: FiHome },
    { id: 'history' as const, label: 'Digest History', icon: FiClock },
    { id: 'settings' as const, label: 'Settings', icon: FiSettings },
  ]

  if (!mounted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <FiLoader className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground font-sans">
        {/* Top Header */}
        <header className="border-b border-border bg-card px-6 py-4">
          <div className="flex items-center justify-between max-w-screen-2xl mx-auto">
            <div className="flex items-center gap-3">
              <FiFileText className="w-5 h-5" />
              <h1 className="font-serif font-bold text-lg tracking-tight">Daily News Digest</h1>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground font-sans cursor-pointer">Sample Data</Label>
                <Switch
                  id="sample-toggle"
                  checked={showSampleData}
                  onCheckedChange={(checked) => setShowSampleData(checked)}
                />
              </div>
              <button
                onClick={() => setActiveScreen('settings')}
                className="p-2 text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Settings"
              >
                <FiSettings className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>

        <div className="flex max-w-screen-2xl mx-auto min-h-[calc(100vh-65px)]">
          {/* Left Sidebar */}
          <aside className="w-56 flex-shrink-0 border-r border-border bg-secondary/20 p-4 hidden md:block">
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon
                const isActive = activeScreen === item.id
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveScreen(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-sans font-medium tracking-tight transition-colors text-left ${isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-secondary'}`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                )
              })}
            </nav>

            <Separator className="my-4" />

            {/* Quick Stats */}
            <div className="space-y-3 px-3">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Quick Stats</p>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Digests</span>
                  <span className="font-mono font-medium">{history.length}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Categories</span>
                  <span className="font-mono font-medium">{preferences.categories.length}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Schedule</span>
                  <Badge variant={schedule?.is_active ? 'default' : 'secondary'} className="text-xs px-1.5 py-0">
                    {schedule?.is_active ? 'On' : 'Off'}
                  </Badge>
                </div>
              </div>
            </div>

            <Separator className="my-4" />

            <AgentStatusIndicator activeAgentId={activeAgentId} />
          </aside>

          {/* Mobile Nav */}
          <div className="md:hidden border-b border-border bg-card px-2 py-1 fixed top-[65px] left-0 right-0 z-10 flex">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = activeScreen === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveScreen(item.id)}
                  className={`flex-1 flex items-center justify-center gap-2 px-2 py-2 text-xs font-sans font-medium transition-colors ${isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              )
            })}
          </div>

          {/* Main Content */}
          <main className="flex-1 p-6 md:p-8 overflow-y-auto md:mt-0 mt-10">
            <ScrollArea className="h-full">
              {activeScreen === 'dashboard' && (
                <DashboardScreen
                  digest={digest}
                  loading={digestLoading}
                  activeAgentId={activeAgentId}
                  statusMessage={statusMessage}
                  onGenerate={handleGenerate}
                  onDownloadPDF={() => handleDownloadPDF()}
                  onSendEmail={() => handleSendEmail()}
                  pdfLoading={pdfLoading}
                  emailLoading={emailLoading}
                  pdfStatus={pdfStatus}
                  emailStatus={emailStatus}
                  schedule={schedule}
                  scheduleLoading={scheduleLoading}
                />
              )}

              {activeScreen === 'history' && (
                <DigestHistoryScreen
                  history={history}
                  onRedownloadPDF={(entry) => handleDownloadPDF({ status: 'success', digest_title: entry.digest_title, generated_date: entry.date, categories: entry.categories, total_articles: entry.total_articles })}
                  onResendEmail={(entry) => handleSendEmail({ status: 'success', digest_title: entry.digest_title, generated_date: entry.date, categories: entry.categories, total_articles: entry.total_articles })}
                  pdfLoading={pdfLoading}
                  emailLoading={emailLoading}
                />
              )}

              {activeScreen === 'settings' && (
                <SettingsScreen
                  preferences={preferences}
                  delivery={delivery}
                  onPreferencesChange={handlePreferencesChange}
                  onDeliveryChange={handleDeliveryChange}
                  schedule={schedule}
                  scheduleLoading={scheduleLoading}
                  executionLogs={executionLogs}
                  onToggleSchedule={handleToggleSchedule}
                  onTriggerNow={handleTriggerNow}
                  onRefreshSchedule={handleRefreshSchedule}
                  scheduleActionStatus={scheduleActionStatus}
                />
              )}

              {/* Bottom Agent Status (mobile) */}
              <div className="mt-8 md:hidden">
                <AgentStatusIndicator activeAgentId={activeAgentId} />
              </div>
            </ScrollArea>
          </main>
        </div>
      </div>
    </ErrorBoundary>
  )
}
