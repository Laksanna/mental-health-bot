"""
RAG Service — ChromaDB vector store backed by the mental health knowledge base.
Uses sentence-transformers/all-MiniLM-L6-v2 for lightweight, local embeddings.
"""

import logging
from pathlib import Path

logger = logging.getLogger(__name__)

_vector_store = None


def initialize_rag() -> None:
    """
    Load the knowledge base into ChromaDB on startup.
    Safe to call multiple times (idempotent).
    """
    global _vector_store

    try:
        from langchain_community.document_loaders import TextLoader
        from langchain_community.vectorstores import Chroma
        from langchain_text_splitters import RecursiveCharacterTextSplitter

        # Try the newer langchain_huggingface package first, fall back to community
        try:
            from langchain_huggingface import HuggingFaceEmbeddings
        except ImportError:
            from langchain_community.embeddings import HuggingFaceEmbeddings  # type: ignore[no-redef]

        kb_path = Path(__file__).parent.parent / "knowledge_base" / "mental_health_docs.txt"

        if not kb_path.exists():
            logger.warning("Knowledge base file not found at %s — RAG disabled.", kb_path)
            return

        logger.info("Loading knowledge base for RAG …")

        embeddings = HuggingFaceEmbeddings(
            model_name="sentence-transformers/all-MiniLM-L6-v2",
            model_kwargs={"device": "cpu"},
        )

        loader = TextLoader(str(kb_path), encoding="utf-8")
        documents = loader.load()

        splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=60)
        chunks = splitter.split_documents(documents)

        _vector_store = Chroma.from_documents(
            documents=chunks,
            embedding=embeddings,
            persist_directory="./chroma_db",
        )

        logger.info("RAG initialized with %d chunks.", len(chunks))

    except Exception as exc:
        logger.error("RAG initialization error: %s", exc)
        _vector_store = None


def retrieve_context(query: str, k: int = 3) -> str:
    """
    Retrieve the top-k most relevant knowledge base passages for a query.

    Returns an empty string if the vector store is unavailable.
    """
    if _vector_store is None:
        return ""

    try:
        docs = _vector_store.similarity_search(query, k=k)
        return "\n\n".join(doc.page_content for doc in docs)
    except Exception as exc:
        logger.warning("RAG retrieval error: %s", exc)
        return ""
