const { getGenAIClient } = require('../config/gemini');
const config = require('../config/environment');
const { generateEmbedding } = require('./embeddingService');
const { queryIndex } = require('./pineconeService');

// Strict response strings as defined by user constraints
const OFF_SCOPE_RESPONSE = "I can only answer questions based on the company's HR Policy.";
const NOT_COVERED_RESPONSE = "This query is not clearly covered in the current HR Policy (Version 1.0, effective June 2026). Please raise it with the Founder directly.";

/**
 * Checks if the user input is a greeting or identity question and returns an instant response if so.
 * Returns null if the input is not a greeting or identity question.
 * @param {string} question - The user input.
 * @returns {string|null} - The polite response, or null.
 */
function getDirectReply(question) {
  const clean = question
    .toLowerCase()
    .replace(/[^\w\s]/g, '') // remove punctuation/emojis
    .trim()
    .replace(/\s+/g, ' ');   // collapse multiple spaces

  const simpleGreetings = new Set([
    'hi', 'hii', 'hiii', 'hiiii', 'hello', 'hey', 'heyy', 'heyyy', 'yo', 'hola', 'gday', 'howdy',
    'hello there', 'hi there', 'hey there'
  ]);

  const morningGreetings = new Set([
    'good morning', 'good mrng', 'good mrg', 'gud morning', 'gud mrng', 'gud mrg'
  ]);

  const afternoonGreetings = new Set([
    'good afternoon', 'gud afternoon'
  ]);

  const eveningGreetings = new Set([
    'good evening', 'gud evening'
  ]);

  const identityQuestions = new Set([
    'who are you', 'who is this', 'what is your name', 'what are you', 'tell me your name'
  ]);

  if (simpleGreetings.has(clean)) {
    return "Hello! How can I help you today?";
  }

  if (morningGreetings.has(clean)) {
    return "Good morning! How can I help you today?";
  }

  if (afternoonGreetings.has(clean)) {
    return "Good afternoon! How can I help you today?";
  }

  if (eveningGreetings.has(clean)) {
    return "Good evening! How can I help you today?";
  }

  if (identityQuestions.has(clean)) {
    return "I am the Automaitee HR Policy Assistant. How can I help you today?";
  }

  return null;
}

/**
 * Orchestrates the full RAG pipeline to answer the user's question.
 * Follows the flow: Question -> Embed -> Pinecone Search -> Context Retrieval -> Prompt -> Gemini -> Output.
 * Uses the official @google/genai SDK api.
 * @param {string} question - The user's input question.
 * @returns {Promise<string>} - The final generated answer.
 */
async function answerQuestion(question) {
  if (!question || typeof question !== 'string' || question.trim() === '') {
    return "Please enter a valid question.";
  }

  const queryText = question.trim();

  // Instant response for greetings or identity questions without running RAG pipeline
  const directResponse = getDirectReply(queryText);
  if (directResponse) {
    return directResponse;
  }

  try {
    // 1. Generate Embedding using Google Gemini Embedding Model (via embeddingService)
    const queryVector = await generateEmbedding(queryText);

    // 2. Search Pinecone for Top Relevant Chunks
    const matches = await queryIndex(queryVector, 5);

    // 3. If Pinecone returns no relevant chunks, return NOT_COVERED_RESPONSE
    if (!matches || matches.length === 0) {
      return NOT_COVERED_RESPONSE;
    }

    // 4. Retrieve Top Relevant Chunks and build Context
    const contextList = [];
    for (const match of matches) {
      const meta = match.metadata || {};
      const content = meta.content || meta.text || '';
      const section = meta.section || '';
      const subsection = meta.subsection || '';
      const clause = meta.clause || '';
      
      let chunkStr = '';
      if (meta.type === 'clause') {
        chunkStr = `[Clause ${clause}] Section: ${section} -> Subsection: ${subsection}\nContent: ${content}`;
      } else {
        chunkStr = `[Block Header: ${meta.header || 'General'}] Section: ${section}\nContent:\n${content}`;
      }
      contextList.push(chunkStr);
    }
    const context = contextList.join('\n\n---\n\n');

    // 5. Build prompt incorporating context and exact constraints
    const ai = getGenAIClient();
    const prompt = `
You are the official AI HR Policy Assistant for Automaitee Digital. Your task is to answer the user's question using ONLY the provided HR Policy and Candidate/Employee Resume Context.

### STRICT POLICY RULES:
1. If the user's question is unrelated to Automaitee Digital's HR Policy, candidate resumes, or employee records (for example: coding questions like Python/Java, general knowledge, weather, public figures like Elon Musk, sports like IPL, explanation of AI, etc.), you must politely respond EXACTLY with:
"${OFF_SCOPE_RESPONSE}"
Do not append any other comments, greetings, or text. Just return that exact phrase.

2. If the user's question is related to the company's HR Policy or candidate/employee records, but the provided context is insufficient, does not contain the answer, or does not clearly cover the query, you must respond EXACTLY with:
"${NOT_COVERED_RESPONSE}"
Do not append any other comments, explanations, or text. Just return that exact phrase.

3. Never answer from your own internal general knowledge or external HR knowledge. Every answer must be strictly supported by the retrieved HR Policy content. Do not fabricate policies or assume missing information.

4. Write a clear, professional, and faithful response. Include the relevant Section Number and Clause Number in your answer whenever available (e.g. Section 2, clause 2.1.1). If multiple clauses apply, mention all of them.

### Retrieved HR Policy Context:
${context}

### User Question:
${queryText}

### Answer:
`;

    // 6. Generate final answer from Gemini using unified SDK
    const result = await ai.models.generateContent({
      model: config.GEMINI_CHAT_MODEL,
      contents: prompt
    });
    
    let answer = result.text.trim();

    // Remove any wrapping quotes that the model might have returned
    if (answer.startsWith('"') && answer.endsWith('"')) {
      answer = answer.substring(1, answer.length - 1).trim();
    }
    if (answer.startsWith("'") && answer.endsWith("'")) {
      answer = answer.substring(1, answer.length - 1).trim();
    }

    return answer;
  } catch (error) {
    console.error('Error in RAG workflow:', error);
    throw error;
  }
}

module.exports = {
  answerQuestion
};
