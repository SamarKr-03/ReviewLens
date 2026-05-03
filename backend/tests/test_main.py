from fastapi.testclient import TestClient

import main


class FakeSentimentPipeline:
    def __call__(self, reviews, truncation, max_length):
        assert truncation is True
        assert max_length == 512
        return [
            {"label": "POSITIVE", "score": 0.95},
            {"label": "NEGATIVE", "score": 0.92},
            {"label": "POSITIVE", "score": 0.55},
        ][: len(reviews)]


def test_analyze_endpoint_returns_summary_topics_and_per_review(monkeypatch):
    monkeypatch.setattr(main, "get_sentiment_pipeline", lambda: FakeSentimentPipeline())
    client = TestClient(main.app)

    response = client.post(
        "/analyze",
        json={
            "reviews": [
                "Battery life is excellent",
                "Delivery was painfully slow",
                "Quality is okay",
            ],
            "neutral_threshold": 0.60,
        },
    )

    assert response.status_code == 200
    body = response.json()
    assert body["summary"] == {"positive": 1, "negative": 1, "neutral": 1, "total": 3}
    assert body["neutral_threshold"] == 0.60
    assert set(body["topics"].keys()) == {"positive", "negative"}
    assert len(body["topics"]["positive"]) <= 4
    assert len(body["topics"]["negative"]) <= 4
    assert body["per_review"][0]["label"] == "positive"
    assert body["per_review"][1]["label"] == "negative"
    assert body["per_review"][2]["label"] == "neutral"


def test_blank_reviews_return_400(monkeypatch):
    monkeypatch.setattr(main, "get_sentiment_pipeline", lambda: FakeSentimentPipeline())
    client = TestClient(main.app)

    response = client.post("/analyze", json={"reviews": [" ", ""]})

    assert response.status_code == 400
    assert response.json()["detail"] == "Please provide at least one non-empty review."


def test_topic_extraction_prefers_meaningful_bigrams():
    topics = main.extract_topics(
        [
            "Battery life is excellent and battery life lasts long",
            "Battery life is better than expected",
            "Delivery speed was excellent",
        ]
    )

    assert "battery life" in topics
    assert len(topics) <= 8


def test_topic_extraction_filters_generic_words():
    topics = main.extract_topics(
        [
            "Total waste of money but battery life lasted long",
            "Price was bad but delivery speed improved",
        ]
    )

    blocked_words = {"total", "waste", "money", "price", "bad"}
    assert not blocked_words.intersection(" ".join(topics).split())
