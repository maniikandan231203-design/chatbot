const path = require('path');
const fs = require('fs');
const { checkIndexStatus, upsertChunks, fetchExistingIds } = require('../services/pineconeService');
const { generateEmbedding } = require('../services/embeddingService');
const { chunkFile } = require('../services/chunkingService');
const { getPineconeClient } = require('../config/pinecone');
const config = require('../config/environment');

async function seed() {
  console.log('==================================================');
  console.log('Automaitee Digital HR Policy RAG - Pinecone Seeding');
  console.log('==================================================');

  try {
    // 1. Check if Pinecone index exists
    const { exists, indexName } = await checkIndexStatus();
    if (!exists) {
      console.log(`Index "${indexName}" does not exist. Attempting to create it...`);
      const client = getPineconeClient();
      await client.createIndex({
        name: indexName,
        dimension: config.EMBEDDING_DIMENSION,
        metric: 'cosine',
        spec: {
          serverless: {
            cloud: 'aws',
            region: 'us-east-1'
          }
        }
      });
      console.log(`Index creation for "${indexName}" initiated. Waiting for index to initialize...`);
      
      let ready = false;
      for (let i = 0; i < 15; i++) {
        console.log('Checking index status...');
        const desc = await client.describeIndex(indexName);
        if (desc && desc.status && desc.status.ready) {
          ready = true;
          break;
        }
        await new Promise(resolve => setTimeout(resolve, 4000));
      }
      
      if (!ready) {
        throw new Error('Index creation timed out. Please verify index status in Pinecone dashboard.');
      }
      console.log('Index is ready for operations.');
    } else {
      console.log(`Pinecone index "${indexName}" found.`);
    }

    // 2. Read and chunk the policy document
    const policyPath = path.join(__dirname, '../HR_Policy_RAG.txt');
    if (!fs.existsSync(policyPath)) {
      throw new Error(`HR Policy text file not found at ${policyPath}`);
    }

    console.log('Parsing and chunking policy file...');
    const chunks = chunkFile(policyPath);
    console.log(`Parsed ${chunks.length} distinct chunks from HR_Policy_RAG.txt.`);

    // 3. Check which chunks already exist in Pinecone
    console.log('Checking Pinecone index for existing chunks to avoid redundant embeddings...');
    const chunkIds = chunks.map(c => c.id);
    const existingIds = await fetchExistingIds(chunkIds, 'HR_Policy_RAG');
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
      process.stdout.write(`[${i + 1}/${chunks.length}] Embedding chunk: ${chunk.id}\r`);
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
          await upsertChunks(batchRecords, 'HR_Policy_RAG');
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
      await upsertChunks(batchRecords, 'HR_Policy_RAG');
      uploadedCount += batchRecords.length;
      console.log(`Success! Uploaded ${uploadedCount} new chunks in total.`);
    } else if (uploadedCount === 0) {
      console.log('No new vectors to upload.');
    }

    console.log(`\nEmbedding step complete. Skipped: ${skippedCount}, Newly Uploaded: ${uploadedCount}.`);
    console.log('==================================================');
    console.log('Seeding successful! RAG Vector DB is fully populated.');
    console.log('==================================================');

  } catch (error) {
    console.error('\nError during Pinecone seeding process:', error);
    process.exit(1);
  }
}

seed();
