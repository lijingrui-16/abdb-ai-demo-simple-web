const ECHARTS_FENCE_START = '```echarts'
const FENCE_END = '```'

function buildMarkdownSegment(content) {
  return {
    type: 'markdown',
    content,
  }
}

function pushMarkdownSegment(segments, content) {
  if (!content) return

  const lastSegment = segments[segments.length - 1]
  if (lastSegment?.type === 'markdown') {
    lastSegment.content += content
    return
  }

  segments.push(buildMarkdownSegment(content))
}

function buildEchartsSegment(option, rawContent) {
  return {
    type: 'echarts',
    option,
    rawContent,
  }
}

function isPlainObject(value) {
  return Object.prototype.toString.call(value) === '[object Object]'
}

function isValidEchartsOption(value) {
  return isPlainObject(value) && Array.isArray(value.series) && value.series.length > 0
}

function safeParseEchartsOption(rawOption) {
  try {
    const parsed = JSON.parse(rawOption)
    if (isValidEchartsOption(parsed)) return parsed
    if (isPlainObject(parsed) && isValidEchartsOption(parsed.option)) return parsed.option
    return null
  } catch {
    return null
  }
}

export function parseAiMessageSegments(content) {
  const normalizedContent = String(content ?? '')
  const segments = []
  let cursor = 0

  while (cursor < normalizedContent.length) {
    const fenceStart = normalizedContent.indexOf(ECHARTS_FENCE_START, cursor)
    if (fenceStart === -1) {
      const markdownContent = normalizedContent.slice(cursor)
      pushMarkdownSegment(segments, markdownContent)
      break
    }

    if (fenceStart > cursor) {
      pushMarkdownSegment(segments, normalizedContent.slice(cursor, fenceStart))
    }

    const codeStart = normalizedContent.indexOf('\n', fenceStart)
    if (codeStart === -1) {
      pushMarkdownSegment(segments, normalizedContent.slice(fenceStart))
      break
    }

    const fenceEnd = normalizedContent.indexOf(`\n${FENCE_END}`, codeStart + 1)
    if (fenceEnd === -1) {
      pushMarkdownSegment(segments, normalizedContent.slice(fenceStart))
      break
    }

    const rawOption = normalizedContent.slice(codeStart + 1, fenceEnd).trim()
    const parsedOption = safeParseEchartsOption(rawOption)
    if (parsedOption) {
      segments.push(buildEchartsSegment(parsedOption, rawOption))
    } else {
      pushMarkdownSegment(
        segments,
        normalizedContent.slice(fenceStart, fenceEnd + `\n${FENCE_END}`.length),
      )
    }

    cursor = fenceEnd + `\n${FENCE_END}`.length
    if (normalizedContent[cursor] === '\n') {
      cursor += 1
    }
  }

  return segments.length ? segments : [buildMarkdownSegment('')]
}
