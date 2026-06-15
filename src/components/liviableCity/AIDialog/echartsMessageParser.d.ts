export interface AiMarkdownSegment {
  type: 'markdown'
  content: string
}

export interface AiEchartsSegment {
  type: 'echarts'
  option: Record<string, any>
  rawContent: string
}

export type AiMessageSegment = AiMarkdownSegment | AiEchartsSegment

export function parseAiMessageSegments(content: string): AiMessageSegment[]
