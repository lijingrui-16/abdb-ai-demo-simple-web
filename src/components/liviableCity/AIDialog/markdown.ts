const escapeHtml = (input: string): string =>
  input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const applyInlineMarkdown = (input: string): string => {
  return input
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
}

const isTableSeparator = (line: string): boolean => {
  const trimmed = line.trim()
  if (!trimmed.includes('|')) return false
  const normalized = trimmed.replace(/\|/g, '').replace(/:/g, '').replace(/-/g, '').trim()
  return normalized.length === 0 && trimmed.includes('-')
}

const splitTableRow = (line: string): string[] => {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  return trimmed.split('|').map((cell) => cell.trim())
}

const splitAlignedRow = (line: string): string[] => {
  return line
    .trim()
    .split(/\t+|\s{2,}/)
    .map((cell) => cell.trim())
    .filter(Boolean)
}

const nextNonEmptyLine = (lines: string[], startIndex: number): string => {
  for (let index = startIndex; index < lines.length; index += 1) {
    const line = (lines[index] ?? '').trim()
    if (line) {
      return line
    }
  }
  return ''
}

const renderTable = (
  lines: string[],
  startIndex: number,
): { html: string; nextIndex: number } | null => {
  const headerLine = lines[startIndex]?.trim()
  const separatorLine = lines[startIndex + 1]?.trim()
  if (
    !headerLine ||
    !separatorLine ||
    !headerLine.includes('|') ||
    !isTableSeparator(separatorLine)
  ) {
    return null
  }

  const headerCells = splitTableRow(headerLine)
  if (headerCells.length === 0) {
    return null
  }

  let index = startIndex + 2
  const bodyRows: string[][] = []

  while (index < lines.length) {
    const line = lines[index]?.trim() ?? ''
    if (!line || !line.includes('|')) {
      break
    }
    bodyRows.push(splitTableRow(line))
    index += 1
  }

  const headHtml = headerCells.map((cell) => `<th>${applyInlineMarkdown(cell)}</th>`).join('')
  const bodyHtml = bodyRows
    .map(
      (cells) =>
        `<tr>${cells.map((cell) => `<td>${applyInlineMarkdown(cell)}</td>`).join('')}</tr>`,
    )
    .join('')

  return {
    html: `<table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>`,
    nextIndex: index,
  }
}

const renderAlignedTable = (
  lines: string[],
  startIndex: number,
): { html: string; nextIndex: number } | null => {
  const headerLine = (lines[startIndex] ?? '').trim()
  const headerCells = splitAlignedRow(headerLine)
  if (headerCells.length < 3) {
    return null
  }

  let index = startIndex + 1
  const bodyRows: string[][] = []

  while (index < lines.length) {
    const rowLine = (lines[index] ?? '').trim()
    if (!rowLine || rowLine === '---') {
      break
    }

    const cells = splitAlignedRow(rowLine)
    if (cells.length !== headerCells.length) {
      break
    }

    bodyRows.push(cells)
    index += 1
  }

  if (bodyRows.length === 0) {
    return null
  }

  const headHtml = headerCells.map((cell) => `<th>${applyInlineMarkdown(cell)}</th>`).join('')
  const bodyHtml = bodyRows
    .map(
      (cells) =>
        `<tr>${cells.map((cell) => `<td>${applyInlineMarkdown(cell)}</td>`).join('')}</tr>`,
    )
    .join('')

  return {
    html: `<table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>`,
    nextIndex: index,
  }
}

export const renderAiMarkdown = (content: string): string => {
  const escapedContent = escapeHtml(String(content ?? ''))
  const lines = escapedContent.split(/\r?\n/)
  const blocks: string[] = []
  let index = 0

  while (index < lines.length) {
    const rawLine = lines[index] ?? ''
    const line = rawLine.trim()

    if (!line) {
      index += 1
      continue
    }

    if (line.startsWith('```')) {
      const langMatch = line.match(/^```(\w*)/)
      const lang = langMatch?.[1] ?? ''
      const codeLines: string[] = []
      index += 1
      while (index < lines.length) {
        const codeLine = lines[index] ?? ''
        if (codeLine.trim() === '```') {
          index += 1
          break
        }
        codeLines.push(codeLine)
        index += 1
      }
      const codeContent = codeLines.join('\n')
      const langAttr = lang ? ` class="language-${lang}"` : ''
      blocks.push(`<pre><code${langAttr}>${codeContent}</code></pre>`)
      continue
    }

    const table = renderTable(lines, index)
    if (table) {
      blocks.push(table.html)
      index = table.nextIndex
      continue
    }

    const alignedTable = renderAlignedTable(lines, index)
    if (alignedTable) {
      blocks.push(alignedTable.html)
      index = alignedTable.nextIndex
      continue
    }

    const headingMatch = line.match(/^(#{1,6})\s+(.*)$/)
    if (headingMatch) {
      const headingHashes = headingMatch[1] ?? ''
      const headingContent = headingMatch[2] ?? ''
      const level = Math.min(headingHashes.length, 6)
      blocks.push(`<h${level}>${applyInlineMarkdown(headingContent)}</h${level}>`)
      index += 1
      continue
    }

    if (line === '---') {
      blocks.push('<hr />')
      index += 1
      continue
    }

    const numberedHeadingMatch = line.match(/^(\d+)\.\s+(.*)$/)
    if (numberedHeadingMatch) {
      const nextLine = nextNonEmptyLine(lines, index + 1)
      if (!/^\d+\.\s+/.test(nextLine)) {
        blocks.push(`<h3>${applyInlineMarkdown(numberedHeadingMatch[2] ?? '')}</h3>`)
        index += 1
        continue
      }
    }

    if (/^[-*+]\s+/.test(line)) {
      const items: string[] = []
      while (index < lines.length) {
        const listLine = (lines[index] ?? '').trim()
        const match = listLine.match(/^[-*+]\s+(.*)$/)
        if (!match) break
        items.push(`<li>${applyInlineMarkdown(match[1] ?? '')}</li>`)
        index += 1
      }
      blocks.push(`<ul>${items.join('')}</ul>`)
      continue
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = []
      while (index < lines.length) {
        const listLine = (lines[index] ?? '').trim()
        const match = listLine.match(/^\d+\.\s+(.*)$/)
        if (!match) break
        items.push(`<li>${applyInlineMarkdown(match[1] ?? '')}</li>`)
        index += 1
      }
      blocks.push(`<ol>${items.join('')}</ol>`)
      continue
    }

    const paragraphLines: string[] = []
    while (index < lines.length) {
      const paragraphLine = lines[index] ?? ''
      const trimmedLine = paragraphLine.trim()
      if (
        !trimmedLine ||
        /^(#{1,6})\s+/.test(trimmedLine) ||
        /^[-*+]\s+/.test(trimmedLine) ||
        trimmedLine === '---' ||
        /^\d+\.\s+/.test(trimmedLine) ||
        renderTable(lines, index) ||
        renderAlignedTable(lines, index)
      ) {
        break
      }
      paragraphLines.push(trimmedLine)
      index += 1
    }

    const paragraphHtml = applyInlineMarkdown(paragraphLines.join('<br />')).replace(
      /(^|<br \/>)([^<]{1,40}?:)\s/g,
      '$1<strong>$2</strong> ',
    )
    blocks.push(`<p>${paragraphHtml}</p>`)
  }

  return blocks.join('')
}
