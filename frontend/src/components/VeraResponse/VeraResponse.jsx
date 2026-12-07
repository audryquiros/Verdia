function inlineContent(text, keyPrefix) {
  const parts = [];
  const pattern = /\*\*(.+?)\*\*|\*([^*\n]+)\*/g;
  let lastIndex = 0;
  let match;
  let index = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > lastIndex) parts.push(text.slice(lastIndex, match.index));
    parts.push(match[1]
      ? <strong key={`${keyPrefix}-${index}`}>{match[1]}</strong>
      : <em key={`${keyPrefix}-${index}`}>{match[2]}</em>);
    index += 1;
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

export default function VeraResponse({ text = '' }) {
  const readableText = String(text)
    .replace(/\b(?:ver|seg[uú]n|de acuerdo con)\s*\[FUENTE\s*\d+\]\s*["“]([^"”]+)["”]/gi, 'Fuente: $1')
    .replace(/\[FUENTE\s*\d+\]/gi, '')
    .replace(/^\s*[:：]\s*/gm, '')
    .replace(/[ \t]{2,}/g, ' ');

  const capabilitiesMatch = readableText.match(/^(Puedo ayudarte a)\s+(.+?)\.\s*(Solo dime .+)$/is);
  if (capabilitiesMatch && capabilitiesMatch[2].includes(';')) {
    const capabilities = capabilitiesMatch[2]
      .split(';')
      .map((item) => item.trim().replace(/^y\s+/i, '').replace(/[.;]+$/, ''))
      .filter(Boolean);
    return (
      <div className="vera-response-content vera-capabilities">
        <p className="vera-capabilities-intro">{capabilitiesMatch[1]}:</p>
        <ul className="vera-capabilities-list">
          {capabilities.map((item, index) => <li key={`capability-${index}`}>{inlineContent(item, `capability-${index}`)}</li>)}
        </ul>
        <p className="vera-capabilities-followup">{capabilitiesMatch[3]}</p>
      </div>
    );
  }

  const lines = readableText.replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let paragraph = [];
  let list = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    blocks.push({ type: 'paragraph', lines: paragraph });
    paragraph = [];
  };
  const flushList = () => {
    if (!list.length) return;
    blocks.push({ type: 'list', lines: list });
    list = [];
  };

  lines.forEach((line) => {
    const item = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.+)$/);
    if (item) {
      flushParagraph();
      list.push(item[1]);
    } else if (!line.trim()) {
      flushParagraph();
      flushList();
    } else {
      flushList();
      paragraph.push(line);
    }
  });
  flushParagraph();
  flushList();

  return (
    <div className="vera-response-content">
      {blocks.map((block, blockIndex) => block.type === 'list' ? (
        <ul key={`list-${blockIndex}`}>
          {block.lines.map((line, lineIndex) => <li key={`item-${lineIndex}`}>{inlineContent(line, `${blockIndex}-${lineIndex}`)}</li>)}
        </ul>
      ) : (
        <p key={`paragraph-${blockIndex}`}>
          {block.lines.map((line, lineIndex) => (
            <span key={`line-${lineIndex}`}>{lineIndex > 0 && <br />}{inlineContent(line, `${blockIndex}-${lineIndex}`)}</span>
          ))}
        </p>
      ))}
    </div>
  );
}
