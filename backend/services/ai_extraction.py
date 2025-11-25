"""
AI-powered indicator extraction service.
Uses dense search (embeddings), BM25 (keyword search), and reranking to find
relevant chunks, then uses OpenAI LLM to extract structured values.
"""
import os
import logging
from typing import List, Dict, Optional, Tuple
import numpy as np
from sentence_transformers import SentenceTransformer, CrossEncoder
from rank_bm25 import BM25Okapi
import re
import json
from openai import OpenAI

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize models (lazy loading)
_embedding_model = None
_reranker_model = None

def get_embedding_model():
    """Lazy load embedding model"""
    global _embedding_model
    if _embedding_model is None:
        # Using a lightweight model for embeddings
        _embedding_model = SentenceTransformer('all-MiniLM-L6-v2')
    return _embedding_model

def get_reranker_model():
    """Lazy load reranker model"""
    global _reranker_model
    if _reranker_model is None:
        # Using cross-encoder for reranking
        _reranker_model = CrossEncoder('cross-encoder/ms-marco-MiniLM-L-6-v2')
    return _reranker_model

def chunk_text(text: str, chunk_size: int = 800, overlap: int = 150) -> List[str]:
    """Split text into overlapping chunks"""
    if not text:
        return []
    
    words = text.split()
    chunks = []
    step = max(1, chunk_size - overlap)  # Ensure step is at least 1
    
    for i in range(0, len(words), step):
        chunk = ' '.join(words[i:i + chunk_size])
        if chunk:  # Only add non-empty chunks
            chunks.append(chunk)
        # Stop if we've covered all words
        if i + chunk_size >= len(words):
            break
    
    logger.info(f"[CHUNKING] Text length: {len(text)} chars, {len(words)} words")
    logger.info(f"[CHUNKING] Created {len(chunks)} chunks with size={chunk_size}, overlap={overlap}, step={step}")
    if chunks:
        logger.info(f"[CHUNKING] First chunk preview: {chunks[0][:150]}...")
        if len(chunks) > 1:
            logger.info(f"[CHUNKING] Last chunk preview: {chunks[-1][:150]}...")
    
    return chunks

def expand_query_with_synonyms(query: str) -> str:
    """
    Expand query with common synonyms to improve search coverage.
    NOTE: This is a simple hardcoded approach. Consider using LLM for better synonym expansion.
    """
    synonyms_map = {
        'vendas': ['vendas', 'vendeu', 'vender', 'vendedor', 'receita', 'faturamento', 'venda'],
        'time': ['time', 'equipe', 'pessoal', 'funcionários', 'colaboradores', 'contratação', 'contratar', 'contratou'],
        'receita': ['receita', 'vendas', 'faturamento', 'renda', 'ganhos'],
        'funcionários': ['funcionários', 'colaboradores', 'equipe', 'time', 'pessoal', 'staff'],
        'crescimento': ['crescimento', 'aumento', 'expansão', 'cresceu', 'aumentou'],
        'produção': ['produção', 'produzir', 'fabricação', 'manufatura'],
    }
    
    query_lower = query.lower()
    expanded_terms = [query]
    
    for key, synonyms in synonyms_map.items():
        if key in query_lower:
            expanded_terms.extend(synonyms)
            break
    
    expanded = ' '.join(expanded_terms)
    logger.info(f"[QUERY EXPANSION] Original: '{query}' -> Expanded: '{expanded}'")
    return expanded

def extract_relevant_chunks(
    transcription_content: str,
    indicator_query: str,
    top_k: int = 5
) -> List[Tuple[str, float]]:
    """
    Extract relevant chunks from transcription using hybrid search:
    1. Dense search (embeddings)
    2. BM25 (keyword search)
    3. Reranking
    """
    if not transcription_content or not indicator_query:
        return []
    
    # Expand query with synonyms
    expanded_query = expand_query_with_synonyms(indicator_query)
    
    # Chunk the transcription with larger chunks to preserve context
    chunks = chunk_text(transcription_content, chunk_size=800, overlap=150)
    if not chunks:
        return []
    
    # 1. Dense search (embeddings) - use expanded query
    embedding_model = get_embedding_model()
    query_embedding = embedding_model.encode([expanded_query])[0]
    chunk_embeddings = embedding_model.encode(chunks)
    
    # Calculate cosine similarity
    dense_scores = np.dot(chunk_embeddings, query_embedding) / (
        np.linalg.norm(chunk_embeddings, axis=1) * np.linalg.norm(query_embedding)
    )
    
    # 2. BM25 (keyword search) - use expanded query
    tokenized_chunks = [chunk.lower().split() for chunk in chunks]
    bm25 = BM25Okapi(tokenized_chunks)
    bm25_scores = bm25.get_scores(expanded_query.lower().split())
    
    # Normalize BM25 scores to 0-1 range
    if bm25_scores.max() > 0:
        bm25_scores = (bm25_scores - bm25_scores.min()) / (bm25_scores.max() - bm25_scores.min())
    else:
        bm25_scores = np.zeros_like(bm25_scores)
    
    # Normalize dense scores to 0-1 range (cosine similarity is already -1 to 1)
    dense_scores_normalized = (dense_scores + 1) / 2  # Convert -1..1 to 0..1
    
    # Combine dense and BM25 scores (weighted average)
    hybrid_scores = 0.6 * dense_scores_normalized + 0.4 * bm25_scores
    
    # 3. Reranking with cross-encoder - use expanded query
    reranker = get_reranker_model()
    pairs = [[expanded_query, chunk] for chunk in chunks]
    rerank_scores = reranker.predict(pairs)
    
    # Normalize rerank scores to 0-1 range (cross-encoder outputs can be negative)
    if rerank_scores.max() > rerank_scores.min():
        rerank_scores_normalized = (rerank_scores - rerank_scores.min()) / (rerank_scores.max() - rerank_scores.min())
    else:
        rerank_scores_normalized = np.ones_like(rerank_scores) * 0.5
    
    # Log score ranges for debugging
    logger.info(f"[SCORING] Dense scores range: [{dense_scores.min():.4f}, {dense_scores.max():.4f}]")
    logger.info(f"[SCORING] BM25 scores range: [{bm25_scores.min():.4f}, {bm25_scores.max():.4f}]")
    logger.info(f"[SCORING] Rerank scores range: [{rerank_scores.min():.4f}, {rerank_scores.max():.4f}]")
    logger.info(f"[SCORING] Hybrid scores range: [{hybrid_scores.min():.4f}, {hybrid_scores.max():.4f}]")
    
    # Final score: combine hybrid search with reranking (both normalized to 0-1)
    final_scores = 0.7 * rerank_scores_normalized + 0.3 * hybrid_scores
    
    logger.info(f"[SCORING] Final scores range: [{final_scores.min():.4f}, {final_scores.max():.4f}]")
    
    # Get top-k chunks - lower threshold to catch more potential matches
    top_indices = np.argsort(final_scores)[::-1][:top_k]
    results = [(chunks[i], float(final_scores[i])) for i in top_indices if final_scores[i] > 0.05]
    
    # Detailed logging for debugging
    logger.info(f"[CHUNK EXTRACTION] Query: '{indicator_query}' | Expanded: '{expanded_query}'")
    logger.info(f"[CHUNK EXTRACTION] Total chunks created: {len(chunks)}")
    logger.info(f"[CHUNK EXTRACTION] Chunks found above threshold (0.05): {len(results)}")
    
    if results:
        logger.info(f"[CHUNK EXTRACTION] Top {min(3, len(results))} chunks:")
        for idx, (chunk, score) in enumerate(results[:3], 1):
            chunk_preview = chunk[:200] + "..." if len(chunk) > 200 else chunk
            logger.info(f"  [{idx}] Score: {score:.4f} | Preview: {chunk_preview}")
    else:
        logger.warning(f"[CHUNK EXTRACTION] No chunks found above threshold!")
        # Log top 3 scores anyway for debugging
        if len(final_scores) > 0:
            top_3_indices = np.argsort(final_scores)[::-1][:3]
            logger.info(f"[CHUNK EXTRACTION] Top 3 scores (below threshold):")
            for idx, i in enumerate(top_3_indices, 1):
                logger.info(f"  [{idx}] Score: {final_scores[i]:.4f} | Chunk: {chunks[i][:100]}...")
    
    return results

def get_openai_client():
    """Get OpenAI client with API key from environment"""
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key or api_key.strip() == "":
        raise ValueError(
            "OPENAI_API_KEY environment variable is not set. "
            "Please set it in your .env file or environment variables. "
            "Get your API key from: https://platform.openai.com/api-keys"
        )
    return OpenAI(api_key=api_key)

def extract_value_from_chunks_with_llm(
    chunks: List[Tuple[str, float]],
    indicator_name: str,
    indicator_description: Optional[str],
    indicator_type: str,
    extraction_query: Optional[str] = None
) -> Optional[Dict]:
    """
    Extract actual value from relevant chunks using OpenAI LLM.
    Uses structured extraction to get both numeric and text values.
    """
    if not chunks:
        return None
    
    # Log individual chunks before combining
    logger.info(f"[LLM EXTRACTION] Chunks received for extraction ({len(chunks)} total):")
    for idx, (chunk, score) in enumerate(chunks[:5], 1):  # Log top 5
        logger.info(f"  Chunk {idx} (score: {score:.4f}):")
        logger.info(f"    {chunk[:400]}{'...' if len(chunk) > 400 else ''}")
    
    # Combine top chunks (use top 3 for context)
    combined_text = '\n\n'.join([chunk for chunk, score in chunks[:3]])
    top_score = chunks[0][1] if chunks else 0.0
    logger.info(f"[LLM EXTRACTION] Using top {min(3, len(chunks))} chunks for extraction")
    
    # Build prompt for extraction
    query = extraction_query or indicator_name
    description = indicator_description or ""
    
    system_prompt = """Você é um especialista em extrair informações estruturadas de transcrições de reuniões de negócios.
Sua tarefa é extrair valores específicos de indicadores dos trechos de texto fornecidos.
Retorne um objeto JSON com a seguinte estrutura:
{
    "value": <valor numérico se encontrado, ou null>,
    "text_value": <trecho de texto relevante que suporta o valor, ou null>,
    "confidence": <0.0 a 1.0 indicando o quão confiante você está na extração>,
    "reasoning": <breve explicação do que você encontrou>
}

Regras IMPORTANTES:
- Se um valor numérico for mencionado (mesmo que em contexto), extraia-o no campo "value"
- Para indicadores de "vendas": procure por números relacionados a vendas, receita, faturamento, quantidade vendida, crescimento percentual
- Para indicadores de "time" ou "equipe": procure por menções a contratações, novos funcionários, expansão de equipe, número de pessoas
- Se apenas informações qualitativas estiverem disponíveis, defina "value" como null e coloque o texto relevante em "text_value"
- Seja GENEROSO na extração - se houver qualquer menção relacionada ao indicador, extraia com confiança média (0.5-0.7)
- Use sinônimos: "vendas" = "vendeu", "vender", "receita"; "time" = "equipe", "funcionários", "contratação"
- Se o indicador não for mencionado de forma alguma, retorne valores null com baixa confiança (<0.3)
- A confiança deve refletir o quão diretamente o texto se relaciona com a consulta do indicador
- Se encontrar números claramente relacionados (ex: "57% nas vendas", "47 bolsas"), extraia com alta confiança (0.8+)"""
    
    user_prompt = f"""Indicador a extrair: {indicator_name}
Tipo de indicador: {indicator_type}
Termos de busca: {query}
{f'Descrição: {description}' if description else ''}

Trechos de texto relevantes da transcrição:
{combined_text}

Extraia o valor para "{indicator_name}" do texto acima. Retorne apenas JSON válido."""
    
    # Log prompts sent to LLM
    logger.info(f"[LLM EXTRACTION] Starting extraction for indicator: '{indicator_name}'")
    logger.info(f"[LLM EXTRACTION] Indicator type: {indicator_type}")
    logger.info(f"[LLM EXTRACTION] Extraction query: '{query}'")
    logger.info(f"[LLM EXTRACTION] Description: '{description}'")
    logger.info(f"[LLM EXTRACTION] Top retrieval score: {top_score:.4f}")
    logger.info(f"[LLM EXTRACTION] Number of chunks used: {min(3, len(chunks))}")
    logger.info(f"[LLM EXTRACTION] Combined text length: {len(combined_text)} chars")
    logger.info(f"[LLM EXTRACTION] System prompt ({len(system_prompt)} chars):")
    logger.info(f"{'─' * 80}")
    logger.info(system_prompt)
    logger.info(f"{'─' * 80}")
    logger.info(f"[LLM EXTRACTION] User prompt ({len(user_prompt)} chars):")
    logger.info(f"{'─' * 80}")
    logger.info(user_prompt)
    logger.info(f"{'─' * 80}")
    
    try:
        client = get_openai_client()
        logger.info(f"[LLM EXTRACTION] Calling OpenAI API (model: gpt-4o-mini)...")
        
        response = client.chat.completions.create(
            model="gpt-4o-mini",  # Using mini for cost efficiency, can switch to gpt-4o if needed
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=0.1,  # Low temperature for consistent extraction
            response_format={"type": "json_object"}
        )
        
        result_text = response.choices[0].message.content
        logger.info(f"[LLM EXTRACTION] Raw LLM response: {result_text}")
        
        result = json.loads(result_text)
        
        # Combine LLM confidence with retrieval score
        llm_confidence = result.get('confidence', 0.5)
        combined_confidence = (llm_confidence * 0.7) + (top_score * 0.3)
        
        # Detailed logging of extraction result
        logger.info(f"[LLM EXTRACTION] Parsed result:")
        logger.info(f"  - value: {result.get('value')} (type: {type(result.get('value')).__name__})")
        logger.info(f"  - text_value: {result.get('text_value', 'N/A')[:200] if result.get('text_value') else 'N/A'}")
        logger.info(f"  - reasoning: {result.get('reasoning', 'N/A')[:200] if result.get('reasoning') else 'N/A'}")
        logger.info(f"  - LLM confidence: {llm_confidence:.4f}")
        logger.info(f"  - Retrieval score: {top_score:.4f}")
        logger.info(f"  - Combined confidence: {combined_confidence:.4f}")
        
        return {
            'value': result.get('value'),
            'text_value': result.get('text_value') or result.get('reasoning'),
            'confidence': combined_confidence,
            'llm_reasoning': result.get('reasoning')
        }
        
    except json.JSONDecodeError as e:
        logger.error(f"[LLM EXTRACTION] JSON decode error: {e}")
        logger.error(f"[LLM EXTRACTION] Failed to parse response: {result_text}")
        return extract_value_from_chunks_simple(chunks, indicator_name, indicator_type)
    except Exception as e:
        # Fallback to simple extraction if LLM fails
        logger.error(f"[LLM EXTRACTION] LLM extraction failed for '{indicator_name}': {e}")
        logger.error(f"[LLM EXTRACTION] Exception type: {type(e).__name__}")
        logger.error(f"[LLM EXTRACTION] Falling back to simple extraction")
        return extract_value_from_chunks_simple(chunks, indicator_name, indicator_type)

def extract_value_from_chunks_simple(
    chunks: List[Tuple[str, float]],
    indicator_name: str,
    indicator_type: str
) -> Optional[Dict]:
    """
    Fallback simple extraction without LLM.
    """
    if not chunks:
        return None
    
    # Combine top chunks
    combined_text = ' '.join([chunk for chunk, score in chunks[:3]])
    
    # Try to extract numeric value
    numbers = re.findall(r'\d+\.?\d*', combined_text)
    numeric_value = None
    if numbers:
        try:
            numeric_value = float(numbers[0])
        except ValueError:
            pass
    
    # Extract text context
    text_value = combined_text[:500] if combined_text else None
    
    return {
        'value': numeric_value,
        'text_value': text_value,
        'confidence': chunks[0][1] if chunks else 0.0
    }

def process_transcription_for_indicators(
    transcription_content: str,
    indicator_templates: List[Dict],
    company_id: Optional[int] = None
) -> List[Dict]:
    """
    Process a transcription against indicator templates and extract values.
    
    Args:
        transcription_content: The transcription text
        indicator_templates: List of indicator template dicts with name, description, extraction_query, etc.
        company_id: Optional company ID to link extracted indicators
    
    Returns:
        List of extracted indicator values ready to be saved
    """
    extracted_indicators = []
    
    logger.info(f"=" * 80)
    logger.info(f"[EXTRACTION PROCESS] Starting extraction process")
    logger.info(f"[EXTRACTION PROCESS] Transcription length: {len(transcription_content)} chars")
    logger.info(f"[EXTRACTION PROCESS] Number of indicator templates: {len(indicator_templates)}")
    logger.info(f"[EXTRACTION PROCESS] Company ID: {company_id}")
    logger.info(f"=" * 80)
    
    for idx, template in enumerate(indicator_templates, 1):
        logger.info(f"\n{'=' * 80}")
        logger.info(f"[INDICATOR {idx}/{len(indicator_templates)}] Processing: '{template['name']}'")
        logger.info(f"{'=' * 80}")
        
        # Build query for extraction
        query = template.get('extraction_query') or template['name']
        if template.get('description'):
            query = f"{query} {template.get('description')}"
        
        logger.info(f"[INDICATOR {idx}] Template details:")
        logger.info(f"  - ID: {template.get('id')}")
        logger.info(f"  - Name: {template['name']}")
        logger.info(f"  - Type: {template.get('indicator_type', 'N/A')}")
        logger.info(f"  - Category: {template.get('category', 'N/A')}")
        logger.info(f"  - Description: {template.get('description', 'N/A')}")
        logger.info(f"  - Extraction query: {template.get('extraction_query', 'N/A')}")
        logger.info(f"  - Final query used: '{query}'")
        
        # Extract relevant chunks
        relevant_chunks = extract_relevant_chunks(transcription_content, query)
        
        if not relevant_chunks:
            logger.warning(f"[INDICATOR {idx}] No relevant chunks found - skipping extraction")
            continue
        
        # Extract value from chunks using LLM
        extracted = extract_value_from_chunks_with_llm(
            relevant_chunks,
            template['name'],
            template.get('description'),
            template.get('indicator_type', ''),
            template.get('extraction_query')
        )
        
        # Lower threshold and add logging
        confidence = extracted.get('confidence', 0) if extracted else 0
        logger.info(f"[INDICATOR {idx}] Extraction result:")
        logger.info(f"  - Extracted: {extracted is not None}")
        logger.info(f"  - Confidence: {confidence:.4f}")
        logger.info(f"  - Value: {extracted.get('value') if extracted else 'N/A'}")
        logger.info(f"  - Text value: {extracted.get('text_value', 'N/A')[:200] if extracted and extracted.get('text_value') else 'N/A'}")
        logger.info(f"  - LLM reasoning: {extracted.get('llm_reasoning', 'N/A')[:200] if extracted and extracted.get('llm_reasoning') else 'N/A'}")
        
        if extracted and confidence > 0.15:  # Lowered from 0.2 to catch more matches
            logger.info(f"[INDICATOR {idx}] ✓ ACCEPTED - Confidence above threshold (0.15)")
            extracted_indicators.append({
                'indicator_definition_id': template['id'],
                'name': template['name'],
                'value': extracted.get('value'),
                'text_value': extracted.get('text_value'),
                'indicator_type': template.get('indicator_type'),
                'category': template.get('category'),
                'description': template.get('description'),
                'company_id': company_id,
                'is_template': False
            })
        else:
            logger.warning(f"[INDICATOR {idx}] ✗ REJECTED - Confidence too low ({confidence:.4f} <= 0.15)")
    
    logger.info(f"\n{'=' * 80}")
    logger.info(f"[EXTRACTION PROCESS] Summary:")
    logger.info(f"  - Total templates processed: {len(indicator_templates)}")
    logger.info(f"  - Indicators extracted: {len(extracted_indicators)}")
    logger.info(f"  - Success rate: {len(extracted_indicators)/len(indicator_templates)*100:.1f}%")
    logger.info(f"{'=' * 80}\n")
    
    return extracted_indicators

