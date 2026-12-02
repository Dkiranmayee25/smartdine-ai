import { Restaurant } from '../types.js';

// Common English and dining stopwords to filter out from TF-IDF vectorization
const STOPWORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are', 'aren',
  'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by',
  'can', 'could', 'did', 'do', 'does', 'doing', 'down', 'during', 'each', 'few', 'for', 'from',
  'further', 'had', 'has', 'have', 'having', 'he', 'her', 'here', 'hers', 'herself', 'him', 'himself',
  'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'itself', 'just', 'me', 'more', 'most',
  'my', 'myself', 'no', 'nor', 'not', 'now', 'of', 'off', 'on', 'once', 'only', 'or', 'other', 'our',
  'ours', 'ourselves', 'out', 'over', 'own', 'same', 'she', 'should', 'so', 'some', 'such', 'than',
  'that', 'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there', 'these', 'they', 'this',
  'those', 'through', 'to', 'too', 'under', 'until', 'up', 'very', 'was', 'we', 'were', 'what', 'when',
  'where', 'which', 'while', 'who', 'whom', 'why', 'with', 'would', 'you', 'your', 'yours', 'yourself'
]);

export interface TFIDFDocument {
  id: string;
  tokens: string[];
  vector: Map<string, number>; // normalized term weights
}

export class TFIDFEngine {
  private documents: Map<string, TFIDFDocument> = new Map();
  private docFrequencies: Map<string, number> = new Map();
  private totalDocs: number = 0;
  private isIndexed: boolean = false;
  private lastIndexedSignature: string = '';

  /**
   * Tokenizes and cleans arbitrary text string into meaningful word tokens.
   */
  public tokenize(text: string): string[] {
    if (!text) return [];
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .map((t) => t.trim())
      .filter((t) => t.length > 2 && !STOPWORDS.has(t));
  }

  /**
   * Builds dense document representations from restaurant catalog.
   */
  public indexRestaurants(restaurants: Restaurant[]): void {
    if (!restaurants || restaurants.length === 0) return;

    // Fast-path: if all candidates are already indexed in our documents store, skip re-indexing entirely
    if (this.isIndexed && this.totalDocs > 0) {
      let allFound = true;
      for (let i = 0; i < restaurants.length; i++) {
        if (!this.documents.has(restaurants[i].id)) {
          allFound = false;
          break;
        }
      }
      if (allFound) {
        return;
      }
    }
    this.documents.clear();
    this.docFrequencies.clear();
    this.totalDocs = restaurants.length;

    for (const r of restaurants) {
      const combinedText = [
        r.name,
        r.tagline,
        r.cuisines.join(' '),
        r.neighborhood,
        r.city,
        r.ambience.join(' '),
        r.occasions.join(' '),
        r.features.join(' '),
        r.popularDishes.map((d) => `${d.name} ${d.description} ${d.category}`).join(' '),
        r.dietary.unsupportedNotes || ''
      ].join(' ');

      const tokens = this.tokenize(combinedText);
      const uniqueTokens = new Set(tokens);
      for (const token of uniqueTokens) {
        this.docFrequencies.set(token, (this.docFrequencies.get(token) || 0) + 1);
      }

      this.documents.set(r.id, {
        id: r.id,
        tokens,
        vector: new Map()
      });
    }

    for (const [, doc] of this.documents) {
      const termCounts = new Map<string, number>();
      for (const t of doc.tokens) {
        termCounts.set(t, (termCounts.get(t) || 0) + 1);
      }

      let sumSquares = 0;
      for (const [term, count] of termCounts) {
        const tf = 1 + Math.log(count);
        const df = this.docFrequencies.get(term) || 1;
        const idf = Math.log(1 + (this.totalDocs / (1 + df))) + 1;
        const tfidf = tf * idf;
        doc.vector.set(term, tfidf);
        sumSquares += tfidf * tfidf;
      }

      const norm = Math.sqrt(sumSquares);
      if (norm > 0) {
        for (const [term, weight] of doc.vector) {
          doc.vector.set(term, weight / norm);
        }
      }
    }

    this.isIndexed = true;
  }

  public computeQuerySimilarities(query: string, candidateIds?: string[]): Map<string, number> {
    const scores = new Map<string, number>();
    const queryTokens = this.tokenize(query);
    if (queryTokens.length === 0 || this.totalDocs === 0) {
      return scores;
    }

    const queryCounts = new Map<string, number>();
    for (const t of queryTokens) {
      queryCounts.set(t, (queryCounts.get(t) || 0) + 1);
    }

    const queryVector = new Map<string, number>();
    let sumSquares = 0;
    for (const [term, count] of queryCounts) {
      const tf = 1 + Math.log(count);
      const df = this.docFrequencies.get(term) || 1;
      const idf = Math.log(1 + (this.totalDocs / (1 + df))) + 1;
      const tfidf = tf * idf;
      queryVector.set(term, tfidf);
      sumSquares += tfidf * tfidf;
    }

    const qNorm = Math.sqrt(sumSquares);
    if (qNorm > 0) {
      for (const [term, weight] of queryVector) {
        queryVector.set(term, weight / qNorm);
      }
    }

    const targetDocIds = candidateIds || Array.from(this.documents.keys());
    for (const id of targetDocIds) {
      const doc = this.documents.get(id);
      if (!doc) {
        scores.set(id, 0);
        continue;
      }

      let dotProduct = 0;
      for (const [term, qWeight] of queryVector) {
        const dWeight = doc.vector.get(term);
        if (dWeight) {
          dotProduct += qWeight * dWeight;
        }
      }
      scores.set(id, Math.max(0, Math.min(1.0, dotProduct)));
    }

    return scores;
  }
}

export const tfidfEngine = new TFIDFEngine();
