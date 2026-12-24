import { strToU8, zipSync } from 'fflate'
import type { Cell, Sheet } from './reports.ts'

// Minimal OOXML package. All user values are inline strings or numbers. The only
// formula is authored here and references numeric cells in the same count row.
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'
const escape = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const letter = (i: number) => String.fromCharCode(65 + i)
function cell(address: string, value: Cell, style: number) {
  const start = '<c r="' + address + '" s="' + style + '"'
  if (value == null) return start + '/>'
  return typeof value === 'number'
    ? start + '><v>' + value + '</v></c>'
    : start + ' t="inlineStr"><is><t xml:space="preserve">' + escape(value) + '</t></is></c>'
}
const font = (size: number, color: string, bold = false) =>
  '<font>' +
  (bold ? '<b/>' : '') +
  '<sz val="' +
  size +
  '"/><color rgb="FF' +
  color +
  '"/><name val="Microsoft YaHei"/></font>'
const fill = (color: string) =>
  '<fill><patternFill patternType="solid"><fgColor rgb="FF' +
  color +
  '"/><bgColor indexed="64"/></patternFill></fill>'
const format = (fontId: number, fillId: number, numFmtId = 0) =>
  '<xf fontId="' +
  fontId +
  '" fillId="' +
  fillId +
  '" borderId="0" numFmtId="' +
  numFmtId +
  '" xfId="0" applyFill="1" applyFont="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'
const styles = `<styleSheet xmlns="${ns}">
<fonts count="4">${font(10, '163450') + font(15, 'FFFFFF', true) + font(10, 'FFFFFF', true) + font(10, '335971')}</fonts>
<fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${['092F59', '14668A', 'ECF5FB', 'F3F8FC', 'FFF1D5'].map(fill).join('')}</fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="9">${[format(0, 0), format(1, 2), format(3, 4), format(2, 3), format(0, 5), format(0, 6), format(0, 6, 4), format(0, 4, 4), format(0, 4, 10)].join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
const width = (v: Cell) => [...String(v ?? '')].reduce((n, c) => n + (c.charCodeAt(0) > 127 ? 2 : 1), 0)
function worksheet(sheet: Sheet, source: string) {
  const { columns, rows } = sheet
  const last = letter(columns.length - 1)
  const widths = columns.map((name, i) =>
    Math.min(
      44,
      rows.reduce((w, row) => Math.max(w, width(row[i]) + 4), Math.max(13, width(name) + 6)),
    ),
  )
  const lines: string[] = []
  const row = (n: number, height: number, content: string) =>
    lines.push(`<row r="${n}" ht="${height}" customHeight="1">${content}</row>`)
  row(1, 34, cell('A1', '  ' + sheet.title, 1))
  row(
    2,
    30,
    cell('A2', '  ' + source + '    |    ' + sheet.period + '    |    ' + rows.length + ' 行', 2),
  )
  const textWidth = widths.reduce((sum, w) => sum + w, 0)
  row(
    3,
    Math.max(42, 16 * Math.ceil((width(sheet.note) * 1.15) / textWidth) + 8),
    cell('A3', '  ' + sheet.note, 2),
  )
  row(4, 26, columns.map((c, i) => cell(letter(i) + '4', c, 3)).join(''))
  const amount = columns.indexOf('差异金额（元）')
  const price = columns.indexOf('成本单价（元）')
  const diff = columns.indexOf('差异数量')
  rows.forEach((values, j) => {
    const n = j + 5
    let lines = 1
    const cells = columns
      .map((column, i) => {
        const ref = letter(i) + n
        const v = values[i]
        lines = Math.max(lines, Math.ceil(width(v) / (widths[i] - 3)))
        if (i === amount) {
          const p = letter(price) + n,
            d = letter(diff) + n
          return `<c r="${ref}" s="7"><f>IF(AND(ISNUMBER(${p}),ISNUMBER(${d})),ROUND(${p}*${d},2),"")</f></c>`
        }
        const style =
          i === price
            ? 6
            : column === '复核人'
              ? 5
              : column === '差异率' || column === '可领用比例'
                ? 8
                : j % 2
                  ? 4
                  : 0
        return cell(ref, v, style)
      })
      .join('')
    row(n, lines * 17 + 8, cells)
  })
  return `<worksheet xmlns="${ns}">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>
<sheetData>${lines.join('')}</sheetData>
<autoFilter ref="A4:${last}${4 + rows.length}"/>
<mergeCells count="3">${[1, 2, 3].map((n) => `<mergeCell ref="A${n}:${last}${n}"/>`).join('')}</mergeCells>
<pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.25" footer="0.25"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
<headerFooter><oddFooter>&amp;L澜仓 WMS    &amp;A&amp;R&amp;P / &amp;N</oddFooter></headerFooter>
</worksheet>`
}

export function workbook(sheets: Sheet[], source: string) {
  const files: Record<string, Uint8Array> = {}
  const put = (path: string, body: string) => {
    files[path] = strToU8(xml + body)
  }
  const relationships = (items: string[]) =>
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    items.join('') +
    '</Relationships>'
  const link = (id: number, type: string, target: string) =>
    `<Relationship Id="rId${id}" Type="${rel}/${type}" Target="${target}"/>`
  const part = (path: string, kind: string) =>
    `<Override PartName="/xl/${path}.xml" ContentType="${mime}${kind}+xml"/>`
  put(
    '[Content_Types].xml',
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>
${part('workbook', 'sheet.main') + part('styles', 'styles') + sheets.map((_, i) => part('worksheets/sheet' + (i + 1), 'worksheet')).join('')}</Types>`,
  )
  put('_rels/.rels', relationships([link(1, 'officeDocument', 'xl/workbook.xml')]))
  put(
    'xl/_rels/workbook.xml.rels',
    relationships([
      link(sheets.length + 1, 'styles', 'styles.xml'),
      ...sheets.map((_, i) => link(i + 1, 'worksheet', 'worksheets/sheet' + (i + 1) + '.xml')),
    ]),
  )
  put(
    'xl/workbook.xml',
    `<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${sheets.map((s, i) => `<sheet name="${escape(s.title)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>
<definedNames>${sheets.map((s, i) => `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${escape(s.title)}'!$1:$4</definedName>`).join('')}</definedNames><calcPr fullCalcOnLoad="1"/></workbook>`,
  )
  put('xl/styles.xml', styles)
  sheets.forEach((s, i) => put('xl/worksheets/sheet' + (i + 1) + '.xml', worksheet(s, source)))
  return zipSync(files, { level: 3 })
}
export function download(sheets: Sheet[], source: string, file: string) {
  const bytes = workbook(sheets, source)
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mime + 'sheet' }))
  const a = document.createElement('a')
  a.href = url
  a.download = file + '.xlsx'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
