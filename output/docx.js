// Writes the lab report as a Word file, laid out like the KCL and KVL reports:
// US Letter, 1 inch margins, 11 pt, Arial headings and Lexend text.
import { zip } from './zip.js';
import { splitHeading } from './report.js';

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const esc = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const LEXEND = '<w:rFonts w:ascii="Lexend" w:hAnsi="Lexend" w:eastAsia="Lexend" w:cs="Lexend"/>';
// how: {b: bold, u: underline, lex: Lexend, sub: subscript}
const run = (text, how = {}) => `<w:r><w:rPr>${how.lex ? LEXEND : ''}${how.b ? '<w:b/><w:bCs/>' : ''}${how.u ? '<w:u w:val="single"/>' : ''}${how.sub ? '<w:vertAlign w:val="subscript"/>' : ''}</w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
const para = (body, { centre, keep, after } = {}) => `<w:p><w:pPr>${keep ? '<w:keepNext/>' : ''}${after ? `<w:spacing w:after="${after}"/>` : ''}${centre ? '<w:jc w:val="center"/>' : ''}</w:pPr>${body}</w:p>`;
const cell = (body, w, keep) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/></w:tcPr><w:p><w:pPr>${keep ? '<w:keepNext/>' : ''}<w:widowControl w:val="0"/><w:spacing w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>${body}</w:p></w:tc>`;

// Column widths in twentieths of a point; the page is 9360 wide inside margins.
export function columnWidths(heads) {
  const w = heads.map((h, k) => (k === 0 ? 810 : k === 1 ? 930 : splitHeading(h)[1] ? 1155 : Math.min(1700, Math.max(1155, 260 + 135 * Math.max(...h.split(' ').map((s) => s.length))))));
  const total = w.reduce((a, b) => a + b, 0);
  return total <= 9360 ? w : w.map((x) => Math.floor((x * 9360) / total));
}

// report: { no, name, caption, resistors, heads, rows }, and if asked for
//   note: a line under the data table, extra: { theory, errors } two more tables
// image: { data: PNG bytes, w, h in pixels at 96 per inch }
// fonts: { regular, bold } TTF bytes
export function makeReport(report, image, fonts) {
  const EMU = 9525, scale = Math.min(1.25, 624 / image.w, 400 / image.h), cx = Math.round(image.w * scale * EMU), cy = Math.round(image.h * scale * EMU);
  const label = { b: true, u: true }, lexLabel = { ...label, lex: true }, lex = { lex: true }, blank = para('');
  const picture = `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="1" name="Circuit diagram" descr="${esc(`Circuit for ${report.caption}`)}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="circuit.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId3"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  const edge = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((s) => `<w:${s} w:val="single" w:sz="8" w:space="0" w:color="000000"/>`).join('');
  const grid = (heads, rows, first = 0) => { const w = columnWidths(first ? ['', ...heads] : heads).slice(first), head = heads.map((h, k) => { const [a, b] = splitHeading(h); return cell(run(a, { b: true }) + (b ? run(b, { b: true, sub: true }) : ''), w[k], first); }).join('');
    return `<w:tbl><w:tblPr><w:tblW w:w="${w.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders>${edge}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${w.map((x) => `<w:gridCol w:w="${x}"/>`).join('')}</w:tblGrid><w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>${head}</w:tr>${rows.map((r, i) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.map((c, k) => cell(run(c, lex), w[k], first && i < rows.length - 1)).join('')}</w:tr>`).join('')}</w:tbl>`; };
  const body = [
    para(run('Experiment no:', label) + run(` ${report.no}`, lex)),
    para(run('Experiment name', label) + run(': ', { b: true }) + run(report.name, lex)),
    blank,
    para(run('Circuit diagram:', lexLabel), { keep: true }),
    para(picture, { centre: true, keep: true }),
    para(run('Figure 1:', lexLabel) + run(` Circuit for ${report.caption}`, lex), { centre: true }),
    blank,
    para(run('Data Table:', lexLabel), { keep: true }),
    ...(report.resistors ? [para(run(report.resistors, lex), { centre: true, keep: true, after: 140 })] : []),
    grid(report.heads, report.rows), report.note ? para(run(report.note, lex), { centre: true }) : blank,
    ...(report.extra ? [report.note ? blank : '', para(run('Calculated values:', lexLabel), { keep: true, after: 140 }), grid(report.extra.theory.heads, report.extra.theory.rows, 1), blank, para(run('Percentage error:', lexLabel) + run(' |measured − calculated| ÷ calculated × 100', lex), { keep: true, after: 140 }), grid(report.extra.errors.heads, report.extra.errors.rows, 1), blank] : []),
  ].join('');
  const rels = (list) => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([id, type, to]) => `<Relationship Id="${id}" Type="${type}" Target="${to}"/>`).join('')}</Relationships>`;
  const key = 'w:fontKey="{00000000-0000-0000-0000-000000000000}"';
  return zip([
    ['[Content_Types].xml', `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="ttf" ContentType="application/x-font-ttf"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/></Types>`],
    ['_rels/.rels', rels([['rId1', `${REL}/officeDocument`, 'word/document.xml']])],
    ['word/document.xml', `${HEAD}<w:document ${NS}><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`],
    ['word/_rels/document.xml.rels', rels([['rId1', `${REL}/styles`, 'styles.xml'], ['rId2', `${REL}/fontTable`, 'fontTable.xml'], ['rId3', `${REL}/image`, 'media/circuit.png']])],
    ['word/styles.xml', `${HEAD}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`],
    ['word/fontTable.xml', `${HEAD}<w:fonts ${NS}><w:font w:name="Arial"/><w:font w:name="Lexend"><w:embedRegular r:id="rId1" ${key}/><w:embedBold r:id="rId2" ${key}/></w:font></w:fonts>`],
    ['word/_rels/fontTable.xml.rels', rels([['rId1', `${REL}/font`, 'fonts/Lexend-regular.ttf'], ['rId2', `${REL}/font`, 'fonts/Lexend-bold.ttf']])],
    ['word/fonts/Lexend-regular.ttf', fonts.regular], ['word/fonts/Lexend-bold.ttf', fonts.bold],
    ['word/media/circuit.png', image.data],
  ]);
}
