// knowledgeExtractor.js
//
// Deterministic, rule-based extraction of structured company knowledge from
// an uploaded document (PDF, DOCX, or plain text). This module intentionally
// contains NO AI/LLM calls, NO embeddings, and NO vector search — every
// output field is produced by regex/heading matching so the same input file
// always produces the same output.
//
// Pipeline:
//   1. readFileAsPages(filePath, mimeType)  -> [{ pageNumber, text }, ...]
//   2. extractKnowledge(pages, fileName)     -> structured knowledge object
//
// The two steps are kept separate on purpose: step 2 is a pure function of
// plain text and is fully unit-testable without touching the filesystem or
// parsing a real PDF.

import fs from 'node:fs/promises'
import path from 'node:path'
import pdfParse from 'pdf-parse/lib/pdf-parse.js'
import mammoth from 'mammoth'

// ---------------------------------------------------------------------------
// Step 1: Text extraction (per-page where the format allows it)
// ---------------------------------------------------------------------------

/**
 * Reads a file from disk and returns its text broken into pages.
 * - PDF: uses pdf-parse with a custom page renderer so we can keep track of
 *   which page number each chunk of text came from (needed for the
 *   `pageNumber` column on every knowledge record).
 * - DOCX: mammoth doesn't expose page boundaries (Word paginates at render
 *   time, not in the file format), so the whole document is treated as a
 *   single "page" (pageNumber = null).
 * - TXT/plain: read as-is, single page.
 *
 * @param {string} filePath absolute path to the file on disk
 * @param {string} mimeType mime type reported at upload time
 * @returns {Promise<{pageNumber: number|null, text: string}[]>}
 */
export async function readFileAsPages(filePath, mimeType = '') {
  const ext = path.extname(filePath).toLowerCase()

  if (mimeType.includes('pdf') || ext === '.pdf') {
    return readPdfAsPages(filePath)
  }

  if (
    mimeType.includes('wordprocessingml') ||
    mimeType === 'application/msword' ||
    ext === '.docx' ||
    ext === '.doc'
  ) {
    const buffer = await fs.readFile(filePath)
    const { value: text } = await mammoth.extractRawText({ buffer })
    return [{ pageNumber: null, text }]
  }

  // Fallback: treat as plain text.
  const text = await fs.readFile(filePath, 'utf8')
  return [{ pageNumber: null, text }]
}

async function readPdfAsPages(filePath) {
  const buffer = await fs.readFile(filePath)
  const pages = []

  // pdf-parse calls `pagerender` once per page (1-indexed via pageData.pageIndex).
  // We render each page to plain text ourselves instead of using pdf-parse's
  // default renderer, purely so we can capture page boundaries.
  await pdfParse(buffer, {
    pagerender: async (pageData) => {
      const textContent = await pageData.getTextContent()
      const text = textContent.items.map((item) => item.str).join(' ')
      pages.push({ pageNumber: pageData.pageIndex + 1, text })
      return text
    },
  })

  if (pages.length === 0) {
    // Defensive fallback in case pagerender wasn't invoked (e.g. empty PDF).
    const fallback = await pdfParse(buffer)
    return [{ pageNumber: 1, text: fallback.text || '' }]
  }

  return pages
}

// ---------------------------------------------------------------------------
// Step 2: Rule-based section parsing
// ---------------------------------------------------------------------------

// Heading patterns we recognize. Matching is done against a *trimmed, short*
// line (<= 60 chars) so we don't accidentally treat a body sentence as a
// heading. Add more synonyms here as real company documents are observed.
const SECTION_HEADINGS = [
  { key: 'mission', pattern: /^mission(\s*statement)?:?$/i },
  { key: 'vision', pattern: /^vision(\s*statement)?:?$/i },
  { key: 'technologies', pattern: /^(technology stack|technologies|tech stack):?$/i },
  { key: 'services', pattern: /^services?(\s*offered)?:?$/i },
  { key: 'certifications', pattern: /^(certifications?|security standards?|compliance(\s*standards?)?):?$/i },
  { key: 'departments', pattern: /^departments?(\s*&?\s*teams)?:?$/i },
  { key: 'pastProjects', pattern: /^(past projects?|project experience|case studies|projects):?$/i },
  { key: 'policies', pattern: /^(policies|company policies):?$/i },
  { key: 'proposalTemplates', pattern: /^(proposal templates?|templates):?$/i },
]

const COMPANY_NAME_LINE = /^company\s*name\s*:?\s*(.+)$/i

// Known certification/security-standard keywords. Used as a second pass so
// certifications mentioned inline (not under a "Certifications" heading)
// are still picked up deterministically.
const CERTIFICATION_KEYWORDS = [
  'ISO 27001', 'ISO 9001', 'ISO 27017', 'ISO 27018',
  'SOC 2', 'SOC2', 'SOC 1',
  'FedRAMP', 'CMMC', 'CMMI',
  'PCI DSS', 'PCI-DSS',
  'HIPAA', 'GDPR', 'NIST 800-53', 'NIST 800-171',
]

function isHeadingLine(line) {
  const trimmed = line.trim()
  if (!trimmed || trimmed.length > 60) return null
  for (const heading of SECTION_HEADINGS) {
    if (heading.pattern.test(trimmed)) return heading.key
  }
  return null
}

/** Splits a section's raw lines into individual bullet/comma-separated items. */
function toItems(lines) {
  const items = []
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue

    // Bulleted / numbered line -> single item.
    const bulletMatch = line.match(/^[-*•]\s+(.+)$/) || line.match(/^\d+[.)]\s+(.+)$/)
    if (bulletMatch) {
      items.push(bulletMatch[1].trim())
      continue
    }

    // Inline comma-separated list (e.g. "React, Node.js, PostgreSQL") — only
    // treat as a list if every token is short, to avoid splitting sentences.
    if (line.includes(',')) {
      const tokens = line.split(',').map((t) => t.trim()).filter(Boolean)
      if (tokens.length > 1 && tokens.every((t) => t.length <= 40)) {
        items.push(...tokens)
        continue
      }
    }

    items.push(line)
  }
  return items
}

/** Best-effort extraction of a 4-digit year, used for past-project records. */
function extractYear(text) {
  const match = text.match(/\b(19|20)\d{2}\b/)
  return match ? match[0] : null
}

/** Best-effort split of "Client: X — Project name" style lines. */
function parsePastProjectLine(line) {
  const clientMatch = line.match(/client\s*:?\s*([^—\-]+)[—-]\s*(.+)/i)
  if (clientMatch) {
    return {
      title: clientMatch[2].trim(),
      clientName: clientMatch[1].trim(),
      completedYear: extractYear(line),
    }
  }
  return { title: line, clientName: null, completedYear: extractYear(line) }
}

// Lightweight keyword -> category lookup for technologies, purely to enrich
// records with a `category` value. Falls back to 'General' when unknown.
const TECH_CATEGORY_KEYWORDS = {
  Frontend: ['react', 'angular', 'vue', 'next.js', 'html', 'css', 'tailwind'],
  Backend: ['node', 'express', 'django', 'flask', 'spring', 'fastapi', '.net', 'laravel'],
  Database: ['postgres', 'postgresql', 'mysql', 'sqlite', 'mongodb', 'oracle', 'redis', 'dynamodb'],
  Cloud: ['aws', 'azure', 'gcp', 'google cloud', 'cloud'],
  DevOps: ['docker', 'kubernetes', 'jenkins', 'terraform', 'ci/cd', 'github actions'],
}

function categorizeTechnology(name) {
  const lower = name.toLowerCase()
  for (const [category, keywords] of Object.entries(TECH_CATEGORY_KEYWORDS)) {
    if (keywords.some((kw) => lower.includes(kw))) return category
  }
  return 'General'
}

/**
 * Parses a single page's text into whichever knowledge sections appear on it.
 * Returns a map of sectionKey -> array of { text, pageNumber } items, plus
 * an optional company name found on that page.
 */
function parsePage(pageText, pageNumber) {
  const lines = pageText.split('\n')
  const sectionLines = {}
  let currentSection = null
  let companyName = null

  const companyLineMatch = pageText.match(COMPANY_NAME_LINE)
  if (companyLineMatch) companyName = companyLineMatch[1].trim()

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue

    const heading = isHeadingLine(line)
    if (heading) {
      currentSection = heading
      sectionLines[currentSection] = sectionLines[currentSection] || []
      continue
    }

    if (COMPANY_NAME_LINE.test(line)) continue // already captured above

    if (currentSection) {
      sectionLines[currentSection] = sectionLines[currentSection] || []
      sectionLines[currentSection].push(line)
    }
  }

  const result = { companyName, sections: {} }
  for (const [key, lines] of Object.entries(sectionLines)) {
    if (key === 'mission' || key === 'vision') {
      result.sections[key] = lines.join(' ').trim()
    } else {
      result.sections[key] = toItems(lines).map((text) => ({ text, pageNumber }))
    }
  }
  return result
}

/**
 * Runs the full rule-based extraction pipeline over a document's pages.
 *
 * @param {{pageNumber: number|null, text: string}[]} pages
 * @param {string} sourceDocument original file name, stored on every record
 * @returns {object} structured knowledge, ready to be persisted via knowledgeRepository
 */
export function extractKnowledge(pages, sourceDocument) {
  const knowledge = {
    company: null, // { name, mission, vision, pageNumber }
    technologies: [],
    services: [],
    certifications: [],
    departments: [],
    pastProjects: [],
    policies: [],
    proposalTemplates: [],
  }

  let companyName = null
  let mission = ''
  let vision = ''
  let missionPage = null
  let visionPage = null
  let companyNamePage = null

  const fullTextForKeywordScan = pages.map((p) => p.text).join('\n')

  for (const page of pages) {
    const { companyName: nameOnPage, sections } = parsePage(page.text, page.pageNumber)

    if (nameOnPage && !companyName) {
      companyName = nameOnPage
      companyNamePage = page.pageNumber
    }

    if (sections.mission && !mission) {
      mission = sections.mission
      missionPage = page.pageNumber
    }
    if (sections.vision && !vision) {
      vision = sections.vision
      visionPage = page.pageNumber
    }

    for (const item of sections.technologies || []) {
      knowledge.technologies.push({
        title: item.text,
        description: null,
        category: categorizeTechnology(item.text),
        sourceDocument,
        pageNumber: item.pageNumber,
      })
    }

    for (const item of sections.services || []) {
      knowledge.services.push({
        title: item.text,
        description: null,
        category: null,
        sourceDocument,
        pageNumber: item.pageNumber,
      })
    }

    for (const item of sections.certifications || []) {
      knowledge.certifications.push({
        title: item.text,
        description: null,
        issuedBy: null,
        validUntil: null,
        sourceDocument,
        pageNumber: item.pageNumber,
      })
    }

    for (const item of sections.departments || []) {
      knowledge.departments.push({
        title: item.text,
        description: null,
        sourceDocument,
        pageNumber: item.pageNumber,
      })
    }

    for (const item of sections.pastProjects || []) {
      const parsed = parsePastProjectLine(item.text)
      knowledge.pastProjects.push({
        title: parsed.title,
        description: item.text,
        clientName: parsed.clientName,
        completedYear: parsed.completedYear,
        sourceDocument,
        pageNumber: item.pageNumber,
      })
    }

    for (const item of sections.policies || []) {
      knowledge.policies.push({
        title: item.text,
        description: null,
        policyType: null,
        sourceDocument,
        pageNumber: item.pageNumber,
      })
    }

    for (const item of sections.proposalTemplates || []) {
      knowledge.proposalTemplates.push({
        title: item.text,
        description: null,
        templateType: null,
        sourceDocument,
        pageNumber: item.pageNumber,
      })
    }
  }

  // Fallback: if no explicit "Company Name:" label was found, use the first
  // short, title-looking line of the document (common on cover pages).
  if (!companyName && pages[0]) {
    const firstLine = (pages[0].text.split('\n').map((l) => l.trim()).find(Boolean) || '')
    if (firstLine && firstLine.length <= 80 && !isHeadingLine(firstLine)) {
      companyName = firstLine
      companyNamePage = pages[0].pageNumber
    }
  }

  if (companyName || mission || vision) {
    knowledge.company = {
      title: companyName || 'Company Profile',
      description: [mission, vision].filter(Boolean).join(' '),
      name: companyName,
      mission: mission || null,
      vision: vision || null,
      sourceDocument,
      pageNumber: companyNamePage || missionPage || visionPage || null,
    }
  }

  // Second pass: catch certifications mentioned inline anywhere in the
  // document (not just under a "Certifications" heading), de-duplicated
  // against what the heading-based pass already found.
  const existingTitles = knowledge.certifications.map((c) => c.title.toUpperCase())
  for (const keyword of CERTIFICATION_KEYWORDS) {
    const upperKeyword = keyword.toUpperCase()
    const alreadyCovered = existingTitles.some((title) => title.includes(upperKeyword) || upperKeyword.includes(title))
    if (!alreadyCovered && fullTextForKeywordScan.toUpperCase().includes(upperKeyword)) {
      knowledge.certifications.push({
        title: keyword,
        description: 'Detected by keyword match (no explicit Certifications section).',
        issuedBy: null,
        validUntil: null,
        sourceDocument,
        pageNumber: null,
      })
      existingTitles.push(upperKeyword)
    }
  }

  return knowledge
}

/** Convenience wrapper: read a file from disk and extract knowledge in one call. */
export async function extractKnowledgeFromFile(filePath, mimeType, sourceDocument) {
  const pages = await readFileAsPages(filePath, mimeType)
  return extractKnowledge(pages, sourceDocument || path.basename(filePath))
}
