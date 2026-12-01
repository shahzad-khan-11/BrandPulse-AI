import React from 'react';

interface MarkdownProps {
  content: string;
}

const renderInlineMarkdown = (text: string): React.ReactNode[] => {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={index} className="font-bold text-[#171A2B]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
};

const parseMarkdown = (text: string): React.ReactNode => {
  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts.map((part, index) => {
    if (part.startsWith('```')) {
      const match = part.match(/```(\w*)\n([\s\S]*?)```/);
      const language = match ? match[1] : '';
      const code = match ? match[2] : part.slice(3, -3);
      return (
        <pre
          key={index}
          className="bg-[#F8F9FC] p-3.5 rounded-xl border border-[#E8EAF2] my-3 overflow-x-auto text-[11px] font-mono text-[#6D4AFF] relative"
        >
          {language && (
            <div className="absolute top-1.5 right-2.5 text-[9px] uppercase font-bold text-[#687087] tracking-wider">
              {language}
            </div>
          )}
          <code className="block mt-2 whitespace-pre text-[#171A2B]">{code}</code>
        </pre>
      );
    }

    const lines = part.split('\n');
    let inTable = false;
    let tableHeaders: string[] = [];
    let tableRows: string[][] = [];
    const elements: React.ReactNode[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      if (line.startsWith('|')) {
        const cells = line
          .split('|')
          .map((c) => c.trim())
          .filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);

        if (line.replace(/[\s|-]/g, '') === '') {
          continue;
        }

        if (!inTable) {
          inTable = true;
          tableHeaders = cells;
        } else {
          tableRows.push(cells);
        }
        continue;
      }

      if (inTable && !line.startsWith('|')) {
        inTable = false;
        elements.push(
          <div
            key={`table-${i}`}
            className="overflow-x-auto my-3 border border-[#E8EAF2] rounded-xl bg-white"
          >
            <table className="min-w-full divide-y divide-[#E8EAF2] text-[11px]">
              <thead className="bg-[#F8F9FC]">
                <tr>
                  {tableHeaders.map((h, idx) => (
                    <th
                      key={idx}
                      className="px-3 py-2 text-left font-bold text-[#687087] uppercase tracking-wider"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAF2] bg-white">
                {tableRows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-[#F8F9FC]">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3 py-2 text-[#171A2B] whitespace-pre-wrap">
                        {renderInlineMarkdown(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        tableHeaders = [];
        tableRows = [];
      }

      if (line === '') {
        continue;
      }

      if (line.startsWith('###')) {
        elements.push(
          <h4
            key={`h3-${i}`}
            className="text-xs font-bold text-[#6D4AFF] mt-4 mb-1.5 uppercase tracking-wide"
          >
            {renderInlineMarkdown(line.slice(3).trim())}
          </h4>
        );
      } else if (line.startsWith('##')) {
        elements.push(
          <h3
            key={`h2-${i}`}
            className="text-xs font-extrabold text-[#171A2B] mt-4 mb-2 uppercase tracking-wide"
          >
            {renderInlineMarkdown(line.slice(2).trim())}
          </h3>
        );
      } else if (line.startsWith('#')) {
        elements.push(
          <h2
            key={`h1-${i}`}
            className="text-sm font-extrabold text-[#171A2B] mt-5 mb-2.5 uppercase tracking-wider"
          >
            {renderInlineMarkdown(line.slice(1).trim())}
          </h2>
        );
      } else if (line.startsWith('-') || line.startsWith('*')) {
        elements.push(
          <div key={`li-${i}`} className="flex items-start gap-2 my-1 text-xs leading-relaxed">
            <span className="text-[#6D4AFF] mt-0.5 shrink-0 font-bold">•</span>
            <span className="text-[#4B5565]">{renderInlineMarkdown(line.slice(1).trim())}</span>
          </div>
        );
      } else if (/^\d+\./.test(line)) {
        const dotIndex = line.indexOf('.');
        const num = line.slice(0, dotIndex);
        const textStr = line.slice(dotIndex + 1).trim();
        elements.push(
          <div key={`li-num-${i}`} className="flex items-start gap-2 my-1 text-xs leading-relaxed">
            <span className="text-[#6D4AFF] font-mono font-bold shrink-0">{num}.</span>
            <span className="text-[#4B5565]">{renderInlineMarkdown(textStr)}</span>
          </div>
        );
      } else {
        elements.push(
          <p key={`p-${i}`} className="text-xs text-[#4B5565] leading-relaxed my-2">
            {renderInlineMarkdown(line)}
          </p>
        );
      }
    }

    if (inTable) {
      elements.push(
        <div
          key="table-final"
          className="overflow-x-auto my-3 border border-[#E8EAF2] rounded-xl bg-white"
        >
          <table className="min-w-full divide-y divide-[#E8EAF2] text-[11px]">
            <thead className="bg-[#F8F9FC]">
              <tr>
                {tableHeaders.map((h, idx) => (
                  <th
                    key={idx}
                    className="px-3 py-2 text-left font-bold text-[#687087] uppercase tracking-wider"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EAF2] bg-white">
              {tableRows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-[#F8F9FC]">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-[#171A2B] whitespace-pre-wrap">
                      {renderInlineMarkdown(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    return <div key={index}>{elements}</div>;
  });
};

const Markdown: React.FC<MarkdownProps> = ({ content }) => {
  return <div className="space-y-1">{parseMarkdown(content)}</div>;
};

export default Markdown;
