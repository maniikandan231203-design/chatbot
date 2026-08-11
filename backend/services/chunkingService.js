const fs = require('fs');
const path = require('path');

/**
 * Parses the HR policy document into RAG chunks.
 * Chunks include individual clauses, glossaries, overview statements, and tables.
 * Each chunk features a structured text string and metadata for rich query compatibility.
 */
function chunkFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  // Normalize line endings
  const lines = content.replace(/\r\n/g, '\n').split('\n');

  const chunks = [];
  let currentSection = '';
  let currentSubsection = '';
  let currentBlockHeader = '';
  let currentBlockLines = [];
  let blockType = ''; // 'glossary', 'table', 'overview', 'subsection-info'

  function flushBlock() {
    if (currentBlockLines.length > 0) {
      const blockText = currentBlockLines.join('\n').trim();
      if (blockText) {
        const cleanHeader = currentBlockHeader || currentSubsection || 'General';
        const baseId = `${blockType}-${cleanHeader.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`.substring(0, 500);
        
        let id = baseId;
        let counter = 1;
        while (chunks.some(c => c.id === id)) {
          id = `${baseId}-${counter++}`;
        }
        
        const chunkText = `Section: ${currentSection}\nHeader: ${cleanHeader}\nContent:\n${blockText}`;
        
        chunks.push({
          id,
          text: chunkText,
          metadata: {
            type: blockType,
            section: currentSection,
            subsection: currentSubsection,
            header: cleanHeader,
            content: blockText
          }
        });
      }
      currentBlockLines = [];
      currentBlockHeader = '';
      blockType = '';
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // 1. Detect Section Header (e.g., SECTION 1 — COMPANY OVERVIEW AND POLICY SCOPE)
    if (line.startsWith('SECTION ')) {
      flushBlock();
      currentSection = line;
      currentSubsection = '';
      continue;
    }

    // 2. Detect Subsection Header (e.g., 1.0 ABOUT THIS DOCUMENT, 1.6 GLOSSARY — SECTION 1, 2.5 ATTENDANCE SUMMARY TABLE)
    const subsectionMatch = line.match(/^(\d+\.\d+)\s+(.+)$/);
    if (subsectionMatch) {
      flushBlock();
      const num = subsectionMatch[1];
      const title = subsectionMatch[2].trim();
      currentSubsection = `${num} ${title}`;

      if (title.includes('GLOSSARY')) {
        currentBlockHeader = currentSubsection;
        blockType = 'glossary';
      } else if (title.includes('SUMMARY TABLE')) {
        currentBlockHeader = currentSubsection;
        blockType = 'table';
      } else if (title.includes('OVERVIEW')) {
        currentBlockHeader = currentSubsection;
        blockType = 'overview';
      } else {
        currentBlockHeader = currentSubsection;
        blockType = 'subsection-info';
      }
      continue;
    }

    // 3. Detect Clause (e.g., clause: 1.0.1 | text)
    if (line.startsWith('clause:')) {
      flushBlock();
      const clauseMatch = line.match(/^clause:\s*([\d\.]+)\s*\|\s*(.+)$/i);
      if (clauseMatch) {
        const clauseNum = clauseMatch[1].trim();
        const clauseText = clauseMatch[2].trim();
        const baseId = `clause-${clauseNum}`;
        let id = baseId;
        let counter = 1;
        while (chunks.some(c => c.id === id)) {
          id = `${baseId}-${counter++}`;
        }
        const chunkText = `Section: ${currentSection}\nSubsection: ${currentSubsection}\nClause: ${clauseNum}\nContent: ${clauseText}`;
        chunks.push({
          id,
          text: chunkText,
          metadata: {
            type: 'clause',
            section: currentSection,
            subsection: currentSubsection,
            clause: clauseNum,
            content: clauseText
          }
        });
      }
      continue;
    }

    // 4. Collect lines for block-based content (glossaries, tables, overviews, general info)
    // Ignore lines that are empty or page markers
    if (line === '') {
      flushBlock();
    } else if (line.startsWith('==Start of') || line.startsWith('==End of') || line.startsWith('==Screenshot')) {
      // Ignore PDF structure artifacts if present in text
      continue;
    } else {
      if (!blockType) {
        // If text appears with no explicit block type, default to overview/info of current subsection
        blockType = 'overview';
        currentBlockHeader = currentSubsection || currentSection || 'General';
      }
      currentBlockLines.push(line);
    }
  }

  // Flush any remaining block at the end of the file
  flushBlock();

  return chunks;
}

module.exports = {
  chunkFile
};
