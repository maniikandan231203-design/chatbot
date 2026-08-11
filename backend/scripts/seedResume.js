const path = require('path');
const fs = require('fs');
const { checkIndexStatus, upsertChunks, fetchExistingIds } = require('../services/pineconeService');
const { generateEmbedding } = require('../services/embeddingService');
const { chunkFile } = require('../services/chunkingService');
const { getPineconeClient } = require('../config/pinecone');
const config = require('../config/environment');

async function seedResume() {
  console.log('==================================================');
  console.log('Automaitee Digital HR Policy RAG - Resume Seeding');
  console.log('==================================================');

  try {
    // 1. Check if Pinecone index exists
    const { exists, indexName } = await checkIndexStatus();
    if (!exists) {
      throw new Error(`Index "${indexName}" does not exist. Please create it first.`);
    } else {
      console.log(`Pinecone index "${indexName}" found.`);
    }

    // 2. Read and chunk the resume document
    const resumePath = path.join(__dirname, '../Candidate_Resume.txt');
    if (!fs.existsSync(resumePath)) {
      throw new Error(`Resume text file not found at ${resumePath}`);
    }

    console.log('Parsing and chunking resume file...');
    const chunks = chunkFile(resumePath);
    console.log(`Parsed ${chunks.length} distinct chunks from Candidate_Resume.txt.`);

    // 3. Check which chunks already exist in Pinecone
    console.log('Checking Pinecone index for existing chunks to avoid redundant embeddings...');
    const chunkIds = chunks.map(c => c.id);
    const existingIds = await fetchExistingIds(chunkIds, 'Candidate_Resume');
    const existingSet = new Set(existingIds);
    console.log(`Found ${existingSet.size} chunks already indexed in Pinecone.`);

    // 4. Generate embeddings and upload missing chunks in batches of 20
    console.log(`Generating embeddings using Google Gemini ${config.GEMINI_EMBEDDING_MODEL}...`);
    let batchRecords = [];
    let skippedCount = 0;
    let uploadedCount = 0;
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      if (existingSet.has(chunk.id)) {
        skippedCount++;
        continue;
      }
      console.log(`[${i + 1}/${chunks.length}] Embedding chunk: ${chunk.id}`);
      try {
        const values = await generateEmbedding(chunk.text);
        batchRecords.push({
          id: chunk.id,
          values,
          metadata: {
            type: chunk.metadata.type,
            section: chunk.metadata.section || '',
            subsection: chunk.metadata.subsection || '',
            clause: chunk.metadata.clause || '',
            header: chunk.metadata.header || '',
            content: chunk.metadata.content || '',
            text: chunk.text
          }
        });

        // Upload to Pinecone for every 20 chunks
        if (batchRecords.length === 20) {
          console.log(`\nUploading batch of 20 chunks to Pinecone...`);
          await upsertChunks(batchRecords, 'Candidate_Resume');
          uploadedCount += batchRecords.length;
          console.log(`Success! Uploaded ${uploadedCount} new chunks so far.`);
          batchRecords = [];
        }
      } catch (err) {
        console.error(`\nFailed to embed/upload chunk ${chunk.id}:`, err);
        throw err;
      }
      // Small delay to avoid API rate limits
      await new Promise(resolve => setTimeout(resolve, 80));
    }

    // Upload any remaining chunks
    if (batchRecords.length > 0) {
      console.log(`\nUploading final batch of ${batchRecords.length} chunks to Pinecone...`);
      await upsertChunks(batchRecords, 'Candidate_Resume');
      uploadedCount += batchRecords.length;
      console.log(`Success! Uploaded ${uploadedCount} new chunks in total.`);
    } else if (uploadedCount === 0) {
      console.log('No new vectors to upload.');
    }

    console.log(`\nEmbedding step complete. Skipped: ${skippedCount}, Newly Uploaded: ${uploadedCount}.`);
    console.log('==================================================');
    console.log('Seeding successful! Candidate resume is fully indexed.');
    console.log('==================================================');

  } catch (error) {
    console.error('\nError during Pinecone seeding process:', error);
    process.exit(1);
  }
}

seedResume();
