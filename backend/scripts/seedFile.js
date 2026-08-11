const path = require('path');
const fs = require('fs');
const pdf = require('pdf-parse');
const { checkIndexStatus, upsertChunks, fetchExistingIds } = require('../services/pineconeService');
const { generateEmbedding } = require('../services/embeddingService');
const { chunkFile } = require('../services/chunkingService');
const config = require('../config/environment');

async function seedFile() {
  console.log('==================================================');
  console.log('Automaitee Digital HR Policy RAG - Generic Seeding');
  console.log('==================================================');

  // Retrieve file argument
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error('Error: Please specify a file to seed.');
    console.error('Usage: npm run seed:file <filename>  OR  node scripts/seedFile.js <filepath>');
    process.exit(1);
  }

  // Handle potential -- prefix passed from npm run seed:file
  let targetPath = args[0];
  if (targetPath === '--' && args.length > 1) {
    targetPath = args[1];
  }

  const absolutePath = path.isAbsolute(targetPath) 
    ? targetPath 
    : path.resolve(process.cwd(), targetPath);

  if (!fs.existsSync(absolutePath)) {
    console.error(`Error: File not found at ${absolutePath}`);
    process.exit(1);
  }

  const ext = path.extname(absolutePath).toLowerCase();
  const baseName = path.basename(absolutePath, ext);
  const namespace = baseName.replace(/[^a-zA-Z0-9_-]/g, '_'); // sanitize namespace name for Pinecone compatibility

  console.log(`Target File: ${absolutePath}`);
  console.log(`Format detected: ${ext}`);
  console.log(`Pinecone Namespace: ${namespace}`);

  let parsePath = absolutePath;
  let tempFilePath = null;

  try {
    // 1. If it's a PDF, extract plain text to a temp file
    if (ext === '.pdf') {
      console.log('Extracting text from PDF file...');
      const dataBuffer = fs.readFileSync(absolutePath);
      const data = await pdf(dataBuffer);
      
      if (!data.text || data.text.trim() === '') {
        throw new Error('PDF extraction returned empty text. Please check the PDF contents.');
      }

      tempFilePath = path.join(path.dirname(absolutePath), `${baseName}_temp_extracted.txt`);
      fs.writeFileSync(tempFilePath, data.text, 'utf-8');
      parsePath = tempFilePath;
      console.log(`Temporary plain text written to: ${tempFilePath}`);
    } else if (ext !== '.txt') {
      throw new Error(`Unsupported file format "${ext}". Only .txt and .pdf files are supported.`);
    }

    // 2. Check if Pinecone index exists
    const { exists, indexName } = await checkIndexStatus();
    if (!exists) {
      throw new Error(`Index "${indexName}" does not exist. Please run standard seed or create it first.`);
    }

    // 3. Chunk the text file (reusing current chunking logic)
    console.log('Chunking the document text...');
    const chunks = chunkFile(parsePath);
    console.log(`Parsed ${chunks.length} distinct chunks.`);

    if (chunks.length === 0) {
      console.log('No valid chunks found to seed.');
      return;
    }

    // 4. Check which chunks already exist in Pinecone namespace to avoid duplication
    console.log(`Checking Pinecone namespace "${namespace}" for existing chunks...`);
    const chunkIds = chunks.map(c => c.id);
    const existingIds = await fetchExistingIds(chunkIds, namespace);
    const existingSet = new Set(existingIds);
    console.log(`Found ${existingSet.size} chunks already indexed in namespace "${namespace}".`);

    // 5. Generate embeddings and upload missing chunks in batches of 20
    console.log(`Generating embeddings using ${config.GEMINI_EMBEDDING_MODEL}...`);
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
          console.log(`\nUploading batch of 20 chunks to namespace "${namespace}"...`);
          await upsertChunks(batchRecords, namespace);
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

    // Upload remaining chunks
    if (batchRecords.length > 0) {
      console.log(`\nUploading final batch of ${batchRecords.length} chunks to namespace "${namespace}"...`);
      await upsertChunks(batchRecords, namespace);
      uploadedCount += batchRecords.length;
      console.log(`Success! Uploaded ${uploadedCount} new chunks in total.`);
    } else if (uploadedCount === 0) {
      console.log('No new vectors to upload.');
    }

    console.log(`\nSeeding complete. Skipped: ${skippedCount}, Newly Uploaded: ${uploadedCount}.`);
    console.log('==================================================');
    console.log(`Seeding successful! Namespace "${namespace}" is fully indexed.`);
    console.log('==================================================');

  } catch (error) {
    console.error('\nError during seeding process:', error);
    process.exit(1);
  } finally {
    // 6. Clean up temporary text file if created
    if (tempFilePath && fs.existsSync(tempFilePath)) {
      try {
        fs.unlinkSync(tempFilePath);
        console.log(`Temporary file cleaned up: ${tempFilePath}`);
      } catch (cleanupErr) {
        console.error(`Failed to delete temporary file ${tempFilePath}:`, cleanupErr);
      }
    }
  }
}

seedFile();
