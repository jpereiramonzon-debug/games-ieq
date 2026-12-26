/**
 * Finds the player-facing Portuguese text in a source file: string literals, template literals
 * (as "text {0} text" with their expressions) and JSX text. Ids, class names, colours, paths,
 * CSS and similar are left alone. Shared by the extractor and the build transform.
 */
import ts from 'typescript';

const SKIP_ATTR = new Set(['className', 'class', 'style', 'key', 'src', 'href', 'id', 'role', 'type', 'name', 'htmlFor', 'rel', 'target', 'lang', 'inputMode', 'autoComplete', 'viewBox', 'd', 'points', 'fill', 'stroke', 'transform', 'textAnchor', 'preserveAspectRatio']);
const SKIP_CALLS = /^(cx|clsx|classNames|matchMedia|querySelector|querySelectorAll|getElementById|addEventListener|removeEventListener|sfx|fx|useBgm|setItem|getItem|removeItem|createElement|getContext|fetch|import|require|postMessage|emit|on|off|lineHash|getPropertyValue|setProperty|animate|log|warn|error|info|debug|assert|test|match|replace|split|startsWith|endsWith|includes|padStart|toLocaleUpperCase|toLocaleLowerCase|localeCompare|normalize|RegExp|Error|TypeError|play|stop|sustain|drum|track|bgm|duckBgm|voice|playVoice|hasVoice|setPhase|frame|drawChar|poseFor|bindCast|heroCard|img|url|formatTime)$/;

/** Is this text something a player reads? */
export function isProse(s) {
  const t = s.trim();
  if (t.length < 2) return false;
  if (!/[A-Za-zÀ-ú]/.test(t)) return false;
  if (/^(#|rgb|hsl|url\(|\/|\.\/|data:|https?:|var\(|calc\()/.test(t)) return false;
  if (/^[a-z][a-zA-Z0-9]*$/.test(t)) return false; // ids, camelCase
  if (/^[a-z0-9_.:\-/|]+$/.test(t)) return false; // kebab ids, keys, paths
  if (/^[A-Z0-9_]+$/.test(t)) return false; // CONSTANTS
  if (/\b\d+(px|rem|em|vh|vw|ms|s|deg|%)\b/.test(t) && !/[À-ú]/.test(t) && t.split(' ').length < 4) return false; // CSS / fonts
  if (/[{};]|=>|\$\{/.test(t) && !/[À-ú]/.test(t)) return false;
  if (/^(bold|normal|italic)\s/.test(t)) return false;
  if (/^(Arrow|Key[A-Z]|Digit|Enter$|Escape$|Backspace$|Space$|Tab$|Shift|Control|Meta|Alt)/.test(t)) return false; // keyboard
  if (/\b[a-z][a-z-]*:[a-z\[]|-\[|\b(px|py|mt|mb|ml|mr|mx|my|pt|pb|pl|pr|gap|w|h)-\d/.test(t)) return false; // Tailwind classes
  if (/^[a-z-]+\(|\b(translate|repeat|minmax|min|max|calc|rotate|scale|rgba?)\(/.test(t) && !/[À-ú]/.test(t)) return false; // CSS functions
  if (/^\(|^(top|bottom|left|right|center)( (top|bottom|left|right|center))?$/.test(t)) return false; // media queries, positions
  // Words a player reads: a space, an accent, or a capitalised word.
  return / /.test(t) || /[À-ú]/.test(t) || /^[A-ZÀ-Ú][a-zà-ú]/.test(t) || /[!?…]$/.test(t);
}

const calleeName = (e) => (ts.isIdentifier(e) ? e.text : ts.isPropertyAccessExpression(e) ? e.name.text : '');

function skipped(node) {
  const p = node.parent;
  if (!p) return true;
  if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isExternalModuleReference(p) || ts.isLiteralTypeNode(p)) return true;
  if (ts.isPropertyAssignment(p) && p.name === node) return true;
  if (ts.isEnumMember(p) || ts.isPropertySignature(p) || ts.isModuleDeclaration(p)) return true;
  if (ts.isElementAccessExpression(p) && p.argumentExpression === node) return true;
  if (ts.isJsxAttribute(p) && SKIP_ATTR.has(p.name.getText())) return true;
  if (ts.isJsxAttribute(p) && /^(data-|aria-(hidden|live|current|expanded|selected|checked|controls|describedby|labelledby))/.test(p.name.getText())) return true;
  if (ts.isJsxExpression(p) && ts.isJsxAttribute(p.parent) && SKIP_ATTR.has(p.parent.name.getText())) return true;
  // Arguments of calls that take ids, class names or code-ish strings.
  let q = node;
  while (q.parent && (ts.isConditionalExpression(q.parent) || ts.isBinaryExpression(q.parent) || ts.isParenthesizedExpression(q.parent) || ts.isArrayLiteralExpression(q.parent))) q = q.parent;
  if (q.parent && (ts.isCallExpression(q.parent) || ts.isNewExpression(q.parent)) && SKIP_CALLS.test(calleeName(q.parent.expression))) return true;
  if (q.parent && ts.isJsxExpression(q.parent) && ts.isJsxAttribute(q.parent.parent) && SKIP_ATTR.has(q.parent.parent.name.getText())) return true;
  // Comparisons with ids: x === 'pessoa'.
  if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(p.operatorToken.kind)) return !isProse(node.text ?? '') || !/ |[À-ú]/.test(node.text ?? '');
  if (ts.isCaseClause(p)) return true;
  // ctx.font = '...', ctx.fillStyle = '...'
  if (ts.isBinaryExpression(p) && ts.isPropertyAccessExpression(p.left) && /^(font|fillStyle|strokeStyle|textAlign|textBaseline|globalCompositeOperation|lineCap|lineJoin|filter|direction)$/.test(p.left.name.text)) return true;
  return false;
}

/** All translatable spans: { start, end, key, exprs?, jsx? } (exprs = source of ${} parts). */
export function findStrings(code, fileName) {
  const sf = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out = [];
  const visit = (n) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      if (!skipped(n) && isProse(n.text)) out.push({ start: n.getStart(sf), end: n.getEnd(), key: n.text, attr: !!n.parent && ts.isJsxAttribute(n.parent) });
      return;
    }
    if (ts.isTemplateExpression(n)) {
      let key = n.head.text;
      const exprs = [];
      const ranges = [];
      n.templateSpans.forEach((sp, i) => {
        exprs.push(sp.expression.getText(sf));
        ranges.push([sp.expression.getStart(sf), sp.expression.getEnd()]);
        key += `{${i}}` + sp.literal.text;
      });
      const plain = key.replace(/\{\d+\}/g, '');
      if (!skipped(n) && isProse(plain) && /[A-Za-zÀ-ú]{2}/.test(plain)) out.push({ start: n.getStart(sf), end: n.getEnd(), key, exprs, ranges });
      n.templateSpans.forEach((sp) => visit(sp.expression));
      return;
    }
    if (ts.isJsxText(n)) {
      const raw = n.getFullText(sf);
      const key = raw.replace(/\s*\n\s*/g, ' ').trim();
      if (key && isProse(key)) {
        const lead = raw.length - raw.trimStart().length;
        const start = n.getFullStart() + lead;
        out.push({ start, end: start + raw.trim().length, key, jsx: true });
      }
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

/** Files that hold player-facing text. */
export const INCLUDE = /\/src\/(games\/|intro\/|net\/|GamesHub\.tsx|App\.tsx|ui\/kit\.tsx)/;
export const EXCLUDE = /(voicesIndex|voiceTakes|\.d\.ts$|\/i18n\/)/;

/**
 * Rewrites a file so every text found in the dictionaries reads its translation at run time:
 * "Sim" -> __t(__D, "Sim"); `Olá ${n}` -> __tf(__D, "Olá {0}", [n]); JSX text -> {__t(...)}.
 * Only the strings of this file go into its inline table. Returns null when nothing changes.
 */
export function transform(code, fileName, dicts, runtimePath) {
  const found = findStrings(code, fileName).filter((s) => s.key in dicts.en || s.key in dicts.es);
  if (!found.length) return null;
  const table = {};
  for (const s of found) table[s.key] = [dicts.en[s.key] ?? null, dicts.es[s.key] ?? null];
  // Rewrites code[a, b) with every translated span inside it (spans can nest: a text inside a
  // ${} of a translated template).
  const render = (a, b) => {
    const inside = found.filter((s) => s.start >= a && s.end <= b);
    const top = inside.filter((s) => !inside.some((o) => o !== s && o.start <= s.start && o.end >= s.end));
    top.sort((x, y) => x.start - y.start);
    let out = '';
    let at = a;
    for (const s of top) {
      out += code.slice(at, s.start);
      const k = JSON.stringify(s.key);
      let rep = s.exprs ? `__tf(__D, ${k}, [${s.ranges.map(([x, y]) => render(x, y)).join(', ')}])` : `__t(__D, ${k})`;
      if (s.jsx || s.attr) rep = `{${rep}}`;
      out += rep;
      at = s.end;
    }
    return out + code.slice(at, b);
  };
  return `import { __t, __tf } from ${JSON.stringify(runtimePath)};\nconst __D = ${JSON.stringify(table)};\n` + render(0, code.length);
}
