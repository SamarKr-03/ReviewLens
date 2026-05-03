from collections import Counter
from functools import lru_cache
from typing import List

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS, CountVectorizer
from transformers import pipeline


MODEL_NAME = "distilbert-base-uncased-finetuned-sst-2-english"
NEUTRAL_CONFIDENCE_THRESHOLD = 0.60

CUSTOM_STOP_WORDS = [
    "a",
    "about",
    "after",
    "all",
    "also",
    "am",
    "an",
    "and",
    "are",
    "arrive",
    "arrived",
    "as",
    "at",
    "be",
    "been",
    "bit",
    "but",
    "by",
    "can",
    "compared",
    "could",
    "day",
    "days",
    "definitely",
    "did",
    "do",
    "does",
    "easily",
    "for",
    "from",
    "had",
    "has",
    "have",
    "he",
    "her",
    "his",
    "how",
    "i",
    "if",
    "in",
    "is",
    "it",
    "its",
    "just",
    "me",
    "month",
    "much",
    "my",
    "no",
    "not",
    "of",
    "on",
    "one",
    "or",
    "our",
    "out",
    "product",
    "purchase",
    "review",
    "she",
    "so",
    "than",
    "that",
    "the",
    "their",
    "them",
    "then",
    "there",
    "this",
    "to",
    "too",
    "took",
    "very",
    "was",
    "we",
    "were",
    "what",
    "when",
    "with",
    "within",
    "would",
    "you",
    "your",
]

EXTRA_TOPIC_STOP_WORDS = [
    "total",
    "use",
    "using",
    "used",
    "working",
    "work",
    "works",
    "waste",
    "concern",
    "value",
    "money",
    "price",
    "vivid",
    "sharp",
    "quality",
    "good",
    "great",
    "bad",
    "nice",
    "product",
    "item",
    "really",
    "just",
    "got",
    "get",
    "make",
    "made",
    "thing",
    "things",
    "said",
    "say",
    "went",
    "going",
    "came",
    "come",
    "way",
    "lot",
    "bit",
    "much",
    "many",
    "well",
    "also",
    "even",
    "still",
    "back",
]

TOPIC_QUALITY_STOP_WORDS = [
    "absolutely",
    "described",
    "easily",
    "excellent",
    "expectations",
    "far",
    "happy",
    "impressed",
    "incredible",
    "lasted",
    "lasts",
    "long",
    "painfully",
    "premium",
    "resolved",
    "satisfied",
    "serious",
    "solid",
    "stunning",
]

DOMAIN_TOPIC_PHRASES = {
    "battery life",
    "build quality",
    "customer service",
    "delivery speed",
    "fast shipping",
    "screen quality",
}


app = FastAPI(
    title="Consumer Insight Engine",
    description="NLP sentiment and topic analysis for e-commerce reviews.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@lru_cache(maxsize=1)
def get_sentiment_pipeline():
    return pipeline("sentiment-analysis", model=MODEL_NAME, tokenizer=MODEL_NAME)


class AnalyzeRequest(BaseModel):
    reviews: List[str] = Field(..., min_length=1)
    neutral_threshold: float = Field(default=NEUTRAL_CONFIDENCE_THRESHOLD, ge=0.50, le=0.99)


class Summary(BaseModel):
    positive: int
    negative: int
    neutral: int
    total: int


class ReviewResult(BaseModel):
    review: str
    label: str
    confidence: float


class TopicGroups(BaseModel):
    positive: List[str]
    negative: List[str]


class AnalyzeResponse(BaseModel):
    summary: Summary
    topics: TopicGroups
    insight: str
    neutral_threshold: float
    per_review: List[ReviewResult]


@app.get("/")
def health_check():
    return {"status": "ok", "service": "Consumer Insight Engine"}


@app.post("/analyze", response_model=AnalyzeResponse)
def analyze_reviews(payload: AnalyzeRequest):
    cleaned_reviews = [review.strip() for review in payload.reviews if review.strip()]

    if not cleaned_reviews:
        raise HTTPException(status_code=400, detail="Please provide at least one non-empty review.")

    classifier = get_sentiment_pipeline()
    model_outputs = classifier(
        cleaned_reviews,
        truncation=True,
        max_length=512,
    )

    per_review = []
    sentiment_counts = Counter({"positive": 0, "negative": 0, "neutral": 0})

    for review, result in zip(cleaned_reviews, model_outputs):
        confidence = float(result["score"])
        model_label = str(result["label"]).lower()
        label = "neutral" if confidence < payload.neutral_threshold else model_label

        sentiment_counts[label] += 1
        per_review.append(
            ReviewResult(
                review=review,
                label=label,
                confidence=round(confidence, 4),
            )
        )

    positive_reviews = [result.review for result in per_review if result.label == "positive"]
    negative_reviews = [result.review for result in per_review if result.label == "negative"]
    topics = TopicGroups(
        positive=extract_topics(positive_reviews, limit=4),
        negative=extract_topics(negative_reviews, limit=4),
    )
    summary = Summary(
        positive=sentiment_counts["positive"],
        negative=sentiment_counts["negative"],
        neutral=sentiment_counts["neutral"],
        total=len(cleaned_reviews),
    )
    insight = build_insight(summary, topics)

    return AnalyzeResponse(
        summary=summary,
        topics=topics,
        insight=insight,
        neutral_threshold=payload.neutral_threshold,
        per_review=per_review,
    )


def extract_topics(reviews: List[str], limit: int = 8) -> List[str]:
    stop_words = sorted(
        set(CUSTOM_STOP_WORDS)
        .union(EXTRA_TOPIC_STOP_WORDS)
        .union(TOPIC_QUALITY_STOP_WORDS)
        .union(ENGLISH_STOP_WORDS)
    )
    vectorizer = CountVectorizer(
        ngram_range=(1, 2),
        stop_words=stop_words,
        min_df=1,
        lowercase=True,
        token_pattern=r"(?u)\b[a-zA-Z][a-zA-Z]+\b",
    )

    try:
        term_matrix = vectorizer.fit_transform(reviews)
    except ValueError:
        return []

    term_counts = term_matrix.sum(axis=0).A1
    doc_counts = (term_matrix > 0).sum(axis=0).A1
    terms = vectorizer.get_feature_names_out()

    scored_terms = []
    for term, count, doc_count in zip(terms, term_counts, doc_counts):
        word_count = len(term.split())
        phrase_bonus = 1.35 if word_count == 2 else 1.0
        domain_bonus = 2.5 if term in DOMAIN_TOPIC_PHRASES else 0.0
        score = (count * phrase_bonus) + (doc_count * 0.20)
        score += domain_bonus
        scored_terms.append((term, score, word_count))

    ranked_terms = sorted(
        scored_terms,
        key=lambda item: (item[1], item[2], item[0]),
        reverse=True,
    )

    selected = []
    selected_word_sets = []

    for term, _, _ in ranked_terms:
        words = set(term.split())
        if any(words.issubset(existing_words) for existing_words in selected_word_sets):
            continue

        selected.append(term)
        selected_word_sets.append(words)

        if len(selected) == limit:
            return selected

    return selected


def build_insight(summary: Summary, topics: TopicGroups) -> str:
    sentiment_values = {
        "positive": summary.positive,
        "negative": summary.negative,
        "neutral": summary.neutral,
    }
    highest_count = max(sentiment_values.values())
    dominant_labels = [label for label, count in sentiment_values.items() if count == highest_count]
    dominant_sentiment = dominant_labels[0]

    if summary.total == 0:
        sentiment_sentence = "No customer sentiment is available yet."
    elif sentiment_values[dominant_sentiment] == 0:
        sentiment_sentence = "Customer sentiment is currently mixed."
    elif len(dominant_labels) > 1:
        sentiment_sentence = "Customer sentiment is mixed."
    elif dominant_sentiment == "positive":
        sentiment_sentence = "Customers are mostly positive."
    elif dominant_sentiment == "negative":
        sentiment_sentence = "Customers are mostly negative."
    else:
        sentiment_sentence = "Customers are mostly neutral."

    combined_topics = topics.positive + topics.negative

    if not combined_topics:
        return f"{sentiment_sentence} No clear recurring themes were detected."

    key_themes = ", ".join(combined_topics[:3])
    return f"{sentiment_sentence} Key themes: {key_themes}."
