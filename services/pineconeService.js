const { getIndex, getPineconeClient } = require('../config/pinecone');
const config = require('../config/environment');

/**
 * Upserts a batch of vectorized chunks into Pinecone index.
 * @param {Array<{id: string, values: number[], metadata: object}>} records - Records to upsert.
 * @param {string} namespace - Optional namespace to upsert into.
 */
async function upsertChunks(records, namespace = '') {
  try {
    const index = getIndex();
    const target = namespace ? index.namespace(namespace) : index;
    // Split into smaller batches of 100 for Pinecone limit safety
    const batchSize = 100;
    for (let i = 0; i < records.length; i += batchSize) {
      const batch = records.slice(i, i + batchSize);
      await target.upsert(batch);
    }
    console.log(`Successfully upserted ${records.length} records to Pinecone namespace "${namespace || 'default'}".`);
  } catch (error) {
    console.error('Error upserting chunks to Pinecone:', error);
    throw error;
  }
}

/**
 * Queries Pinecone for top relevant matches for a given query vector.
 * Queries all active namespaces in parallel and merges findings.
 * @param {number[]} queryVector - The query embedding vector.
 * @param {number} topK - The number of matches to retrieve (default: 5).
 * @returns {Promise<Array<{id: string, score: number, metadata: object}>>} - Matching records.
 */
async function queryIndex(queryVector, topK = 5) {
  try {
    const index = getIndex();
    
    // 1. Retrieve all active namespaces dynamically
    const stats = await index.describeIndexStats();
    const namespaces = Object.keys(stats.namespaces || {});
    
    // Fallback to query default namespace if no namespaces are returned
    if (namespaces.length === 0) {
      namespaces.push('');
    }
    
    // 2. Query each namespace in parallel
    const queryPromises = namespaces.map(async (ns) => {
      try {
        const target = ns ? index.namespace(ns) : index;
        const queryResponse = await target.query({
          vector: queryVector,
          topK,
          includeMetadata: true,
        });
        return queryResponse.matches || [];
      } catch (err) {
        console.error(`Error querying namespace "${ns}":`, err);
        return [];
      }
    });
    
    const results = await Promise.all(queryPromises);
    
    // 3. Merge matches, sort by score descending, and limit to topK
    const mergedMatches = results.flat();
    mergedMatches.sort((a, b) => (b.score || 0) - (a.score || 0));
    
    return mergedMatches.slice(0, topK);
  } catch (error) {
    console.error('Error querying Pinecone index:', error);
    throw error;
  }
}

/**
 * Checks if the Pinecone index exists.
 * Helps verify connectivity and initialization.
 */
async function checkIndexStatus() {
  try {
    const client = getPineconeClient();
    const indexName = config.PINECONE_INDEX;
    const indexList = await client.listIndexes();
    
    // Support both direct array format and object-wrapped indexes array
    const indexes = Array.isArray(indexList) ? indexList : (indexList.indexes || []);
    const exists = indexes.some(idx => idx.name === indexName);
    
    return { exists, indexName };
  } catch (error) {
    console.error('Error checking Pinecone index status:', error);
    throw error;
  }
}

/**
 * Fetches existing records by ID to see which ones are already indexed.
 * @param {string[]} ids - Chunk IDs to check.
 * @param {string} namespace - Optional namespace to check.
 * @returns {Promise<string[]>} - List of IDs that already exist in Pinecone.
 */
async function fetchExistingIds(ids, namespace = '') {
  try {
    const index = getIndex();
    const target = namespace ? index.namespace(namespace) : index;
    const existing = [];
    const batchSize = 100;
    for (let i = 0; i < ids.length; i += batchSize) {
      const batch = ids.slice(i, i + batchSize);
      const response = await target.fetch(batch);
      if (response && response.records) {
        existing.push(...Object.keys(response.records));
      }
    }
    return existing;
  } catch (error) {
    console.error(`Error fetching existing IDs from Pinecone namespace "${namespace || 'default'}":`, error);
    return [];
  }
}

module.exports = {
  upsertChunks,
  queryIndex,
  checkIndexStatus,
  fetchExistingIds
};
